package com.credilink.service

import com.credilink.dto.response.PaginationInfo
import com.credilink.entity.PortfolioMember
import com.credilink.entity.User
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.PortfolioRoleRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

data class InviteMemberRequest(
    val email: String,
    val role: String
)

data class MemberResponse(
    val id: String,
    val userId: String,
    val email: String,
    val firstName: String,
    val lastName: String,
    val role: String,
    val status: String,
    val isOwner: Boolean,
    val invitedByName: String?,
    val joinedAt: String
)

@Service
class PortfolioMemberService(
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val portfolioRoleRepository: PortfolioRoleRepository,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository,
    private val emailService: EmailService,
    private val portfolioScopeManager: com.credilink.iam.PortfolioScopeManager,
    @Value("\${app.frontend-url}") private val frontendUrl: String,
    @Value("\${app.invite-token.expiry-seconds:604800}") private val inviteExpirySeconds: Long
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getMyMembership(portfolioId: UUID, userId: UUID): Map<String, Any?> {
        val member = portfolioMemberRepository.findByPortfolioIdAndUserId(portfolioId, userId)
            ?: return mapOf("role" to null, "isMember" to false)

        return mapOf(
            "isMember" to true,
            "role" to (member.portfolioRole?.name ?: "Unknown"),
            "status" to member.status,
        )
    }

    /**
     * Returns the unioned list of "users who can be assigned work in this portfolio":
     *
     *   • Active/accepted portfolio members (via portfolio_member rows)
     *   • The tenant Owner — implicit access to every portfolio, never has a member row
     *
     * The dedicated endpoint avoids two failure modes:
     *   1. Listing all tenant users (as the wizard used to) — surfaces STAFF without portfolio
     *      access who'd 403 on every action after assignment.
     *   2. Listing only portfolio_member rows — silently drops the Owner, who's the most
     *      common assignee on small teams.
     *
     * Returned shape mirrors `MemberResponse` for client reuse; the owner gets a synthetic
     * id (`owner-<userId>`) so it stays distinguishable from real membership rows.
     */
    @Transactional(readOnly = true)
    fun getAssignableUsers(portfolioId: UUID, tenantId: UUID): List<MemberResponse> {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()

        // Active/accepted members only — pending/suspended users can't act yet.
        val members = portfolioMemberRepository.findByPortfolioId(portfolioId, Pageable.unpaged()).content
            .filter { it.status == "ACTIVE" || it.status == "ACCEPTED" }
        val memberUserIds = members.mapNotNull { it.userId }
        val ownerUserId = tenant.ownerUserId
        val ownerIncludedAsMember = ownerUserId != null && ownerUserId in memberUserIds

        // Resolve user records in one batch — owner included so we get their name without a
        // second round-trip if they're not also a member.
        val allUserIds = (memberUserIds + listOfNotNull(ownerUserId)).distinct()
        val usersById = userRepository.findAllById(allUserIds).associateBy { it.id }

        val memberRows = members.mapNotNull { member ->
            val user = usersById[member.userId] ?: return@mapNotNull null
            MemberResponse(
                id = member.id.toString(),
                userId = user.id.toString(),
                email = user.email!!,
                firstName = user.firstName ?: "",
                lastName = user.lastName ?: "",
                role = member.portfolioRole?.name ?: "Unknown",
                status = user.status,
                isOwner = ownerUserId == user.id,
                invitedByName = null,
                joinedAt = member.createdAt.toString(),
            )
        }

        // Synthetic owner row — only when the owner isn't already represented by a real
        // portfolio_member, otherwise we'd duplicate them in the dropdown.
        val ownerRow = if (ownerUserId != null && !ownerIncludedAsMember) {
            usersById[ownerUserId]?.let { user ->
                MemberResponse(
                    id = "owner-${user.id}",
                    userId = user.id.toString(),
                    email = user.email!!,
                    firstName = user.firstName ?: "",
                    lastName = user.lastName ?: "",
                    role = "Owner",
                    status = user.status,
                    isOwner = true,
                    invitedByName = null,
                    joinedAt = user.createdAt.toString(),
                )
            }
        } else null

        // Owner first — they're the most common assignee on small-team setups.
        return listOfNotNull(ownerRow) + memberRows
    }

    /**
     * Returns a paginated list of portfolio members.
     *
     * Key design decisions:
     * - Uses Spring Data's Pageable for offset-based pagination (consistent with other list endpoints).
     * - Eagerly resolves inviter names in a single pass to avoid N+1 queries on the user table.
     * - Owner status is derived from the tenant's ownerUserId — no extra column needed.
     */
    @Transactional(readOnly = true)
    fun listMembers(portfolioId: UUID, tenantId: UUID, pageable: Pageable): Pair<List<MemberResponse>, PaginationInfo> {
        val page = portfolioMemberRepository.findByPortfolioId(portfolioId, pageable)
        val tenant = tenantRepository.findById(tenantId).orElseThrow()

        // Batch-load all referenced user IDs (members + inviters) to avoid N+1
        val memberUserIds = page.content.mapNotNull { it.userId }
        val inviterIds = page.content.mapNotNull { it.invitedBy }
        val allUserIds = (memberUserIds + inviterIds).distinct()
        val usersById = userRepository.findAllById(allUserIds).associateBy { it.id }

        val members = page.content.mapNotNull { member ->
            val user = usersById[member.userId] ?: return@mapNotNull null
            val inviter = member.invitedBy?.let { usersById[it] }
            val inviterName = inviter?.let { "${it.firstName ?: ""} ${it.lastName ?: ""}".trim() }

            MemberResponse(
                id = member.id.toString(),
                userId = user.id.toString(),
                email = user.email!!,
                firstName = user.firstName ?: "",
                lastName = user.lastName ?: "",
                role = member.portfolioRole?.name ?: "Unknown",
                status = user.status,
                isOwner = tenant.ownerUserId == user.id,
                invitedByName = if (tenant.ownerUserId == user.id) null else inviterName,
                joinedAt = member.createdAt.toString()
            )
        }

        val pagination = PaginationInfo(
            page = page.number,
            size = page.size,
            totalElements = page.totalElements,
            totalPages = page.totalPages,
            isFirst = page.isFirst,
            isLast = page.isLast
        )

        return members to pagination
    }

    /**
     * Invites a user to the portfolio.
     *
     * Three paths (global user identity model):
     * 1. User already exists globally AND already a member → error (duplicate).
     * 2. User already exists globally but NOT a member → add to portfolio.
     * 3. User doesn't exist → create globally with pending status, send invite email.
     *
     * Key: we look up by email GLOBALLY, not per-tenant. One email = one user.
     */
    @Transactional
    fun inviteMember(
        portfolioId: UUID,
        tenantId: UUID,
        inviterId: UUID,
        request: InviteMemberRequest
    ): MemberResponse {
        val email = request.email.trim().lowercase()

        val portfolioRole = portfolioRoleRepository.findByPortfolioIdAndName(portfolioId, request.role)
            ?: throw IllegalArgumentException("Role '${request.role}' not found in this portfolio")

        // Global lookup — one user per email
        val existingUser = userRepository.findByEmail(email)
        if (existingUser != null && portfolioMemberRepository.existsByPortfolioIdAndUserId(portfolioId, existingUser.id!!)) {
            throw IllegalStateException("This user is already a member of this portfolio")
        }

        val user: User
        if (existingUser != null) {
            // User exists globally — just add them to this portfolio
            user = existingUser
        } else {
            // Create new global user — home tenant is the inviter's tenant for now
            // (will be reassigned if they sign up independently later)
            val nameParts = email.substringBefore("@").split(".")
            user = User().apply {
                this.tenantId = tenantId
                this.email = email
                this.firstName = nameParts.getOrElse(0) { "User" }.replaceFirstChar { it.uppercase() }
                this.lastName = nameParts.getOrElse(1) { "" }.replaceFirstChar { it.uppercase() }
                this.inviteToken = UUID.randomUUID().toString()
                this.inviteTokenExpiresAt = Instant.now().plusSeconds(inviteExpirySeconds)
                this.status = "Pending"
                this.isActive = false
                this.externalId = null
                this.authProvider = "otp"
            }
            userRepository.save(user)
            sendInviteEmail(tenantId, portfolioId, inviterId, user, request.role)
        }

        val member = PortfolioMember().apply {
            this.portfolio = portfolioRole.portfolio
            this.userId = user.id
            this.portfolioRole = portfolioRole
            this.invitedBy = inviterId
        }
        val saved = portfolioMemberRepository.save(member)

        // IAM scoped role assignment handled by controller after transaction commits

        val inviter = userRepository.findById(inviterId).orElse(null)
        val inviterName = inviter?.let { "${it.firstName ?: ""} ${it.lastName ?: ""}".trim() }
        val tenant = tenantRepository.findById(tenantId).orElseThrow()

        return MemberResponse(
            id = saved.id.toString(),
            userId = user.id.toString(),
            email = user.email!!,
            firstName = user.firstName ?: "",
            lastName = user.lastName ?: "",
            role = request.role,
            status = user.status,
            isOwner = tenant.ownerUserId == user.id,
            invitedByName = inviterName,
            joinedAt = saved.createdAt.toString()
        )
    }

    /**
     * Resends the invite email for a pending member.
     * Refreshes the invite token with a new 7-day expiry.
     */
    @Transactional
    fun resendInvite(portfolioId: UUID, memberId: UUID, tenantId: UUID, inviterId: UUID) {
        val member = portfolioMemberRepository.findById(memberId).orElseThrow {
            IllegalArgumentException("Member not found")
        }
        val user = userRepository.findById(member.userId!!).orElseThrow()

        if (user.status != "Pending") {
            throw IllegalStateException("Can only resend invites for pending members")
        }

        // Refresh token
        user.inviteToken = UUID.randomUUID().toString()
        user.inviteTokenExpiresAt = Instant.now().plusSeconds(inviteExpirySeconds)
        userRepository.save(user)

        val roleName = member.portfolioRole?.name ?: "Member"
        sendInviteEmail(tenantId, portfolioId, inviterId, user, roleName)
    }

    /**
     * Changes a member's portfolio role.
     */
    @Transactional
    fun reassignRole(portfolioId: UUID, memberId: UUID, tenantId: UUID, newRoleName: String) {
        val member = portfolioMemberRepository.findById(memberId).orElseThrow {
            IllegalArgumentException("Member not found")
        }
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        if (tenant.ownerUserId == member.userId) {
            throw IllegalStateException("Cannot reassign the portfolio owner's role")
        }
        val oldIamRoleName = member.portfolioRole?.iamRoleName
        val isPending = member.status.equals("Pending", ignoreCase = true)
        val newRole = portfolioRoleRepository.findByPortfolioIdAndName(portfolioId, newRoleName)
            ?: throw IllegalArgumentException("Role '$newRoleName' not found in this portfolio")
        member.portfolioRole = newRole
        portfolioMemberRepository.save(member)

        // Sync to IAM — uses the stable iam_role_name (not the user-facing display name) so
        // renames don't break the IAM grant. Skipped for Pending members: they haven't accepted
        // the invite yet, so no IAM user record exists. The role assignment will happen when
        // they accept and the invite-acceptance flow assigns the scoped role.
        if (!isPending) {
            try {
                if (oldIamRoleName != null) {
                    portfolioScopeManager.reassignScopedRole(tenantId, portfolioId, member.userId!!, oldIamRoleName, newRole.iamRoleName)
                }
            } catch (e: Exception) {
                log.warn("Failed to reassign IAM scoped role: {}", e.message)
            }
        }
    }

    @Transactional
    fun removeMember(portfolioId: UUID, memberId: UUID, tenantId: UUID) {
        val member = portfolioMemberRepository.findById(memberId).orElseThrow {
            IllegalArgumentException("Member not found")
        }
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        if (tenant.ownerUserId == member.userId) {
            throw IllegalStateException("Cannot remove the portfolio owner")
        }
        val iamRoleName = member.portfolioRole?.iamRoleName
        val isPending = member.status.equals("Pending", ignoreCase = true)
        portfolioMemberRepository.delete(member)

        // Sync to IAM — stable iam_role_name, not the display name. Skipped for Pending members
        // (no IAM user record exists yet — the IAM lib would throw "User not found"). REQUIRES_NEW
        // on removeScopedRole keeps any future IAM failure from poisoning this transaction, but
        // skipping the call when we know it'll fail is cleaner and avoids the noise in logs.
        if (!isPending) {
            try {
                if (iamRoleName != null) {
                    portfolioScopeManager.removeScopedRole(tenantId, portfolioId, member.userId!!, iamRoleName)
                }
            } catch (e: Exception) {
                log.warn("Failed to remove IAM scoped role: {}", e.message)
            }
        }
    }

    @Transactional
    fun suspendMember(portfolioId: UUID, memberId: UUID, tenantId: UUID) {
        val member = portfolioMemberRepository.findById(memberId).orElseThrow {
            IllegalArgumentException("Member not found")
        }
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        if (tenant.ownerUserId == member.userId) {
            throw IllegalStateException("Cannot suspend the portfolio owner")
        }
        val user = userRepository.findById(member.userId!!).orElseThrow()
        user.status = "Suspended"
        user.isActive = false
        userRepository.save(user)
    }

    private fun sendInviteEmail(tenantId: UUID, portfolioId: UUID, inviterId: UUID, user: User, roleName: String) {
        val inviter = userRepository.findById(inviterId).orElseThrow()
        val portfolio = portfolioRepository.findById(portfolioId).orElse(null)
        val portfolioName = portfolio?.name ?: tenantRepository.findById(tenantId).orElseThrow().name!!
        val inviteLink = "$frontendUrl/invite/${user.inviteToken}"

        try {
            emailService.sendInviteEmail(
                tenantId = tenantId,
                to = user.email!!,
                userName = user.firstName!!,
                inviterName = "${inviter.firstName} ${inviter.lastName}".trim(),
                orgName = portfolioName,
                inviteLink = inviteLink,
                role = roleName
            )
            log.info("Invite email sent to {} for tenant {}", user.email, tenantId)
        } catch (e: Exception) {
            log.warn("Failed to send invite email to {}: {}", user.email, e.message)
        }
    }
}
