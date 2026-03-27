package com.credilink.service

import com.credilink.dto.request.AcceptInviteRequest
import com.credilink.dto.request.InviteUserRequest
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.UserResponse
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.enums.Role
import com.credilink.exception.BadRequestException
import com.credilink.exception.DuplicateResourceException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.mapper.toSummary
import com.credilink.entity.StaffGroupMember
import com.credilink.repository.StaffGroupMemberRepository
import com.credilink.repository.StaffGroupRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.security.CustomUserDetails
import com.credilink.security.JwtTokenProvider
import com.credilink.tenant.PlanEnforcementService
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.data.domain.Pageable
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service("appUserService")
class UserService(
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository,
    private val staffGroupRepository: StaffGroupRepository,
    private val staffGroupMemberRepository: StaffGroupMemberRepository,
    private val planEnforcementService: PlanEnforcementService,
    private val auditService: AuditService,
    private val emailService: EmailService,
    private val jwtTokenProvider: JwtTokenProvider,
    @Value("\${app.frontend-url}") private val frontendUrl: String,
    @Value("\${app.invite-token.expiry-seconds:604800}") private val inviteTokenExpirySeconds: Long
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getUsers(tenantId: UUID, pageable: Pageable): Pair<List<UserResponse>, PaginationInfo> {
        val page = userRepository.findByTenantId(tenantId, pageable)
        val users = page.content.map { it.toResponse() }
        val pagination = PaginationInfo(
            page = page.number,
            size = page.size,
            totalElements = page.totalElements,
            totalPages = page.totalPages,
            isFirst = page.isFirst,
            isLast = page.isLast
        )
        return Pair(users, pagination)
    }

    @Transactional(readOnly = true)
    fun getUser(userId: UUID, tenantId: UUID): UserResponse {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }
        if (user.tenantId != tenantId) {
            throw ResourceNotFoundException("User not found")
        }
        return user.toResponse()
    }

    @Transactional
    fun inviteUser(tenantId: UUID, request: InviteUserRequest): UserResponse {
        planEnforcementService.checkCanInviteUser(tenantId)

        if (userRepository.existsByEmailAndTenantId(request.email, tenantId)) {
            throw DuplicateResourceException("User with this email already exists in your organization")
        }

        if (request.role == Role.OWNER) {
            throw BadRequestException("Cannot invite a user with OWNER role")
        }

        val inviteToken = UUID.randomUUID().toString()
        val user = User().apply {
            this.tenantId = tenantId
            email = request.email
            firstName = request.firstName
            lastName = request.lastName
            role = request.role
            isActive = false
            this.inviteToken = inviteToken
            inviteTokenExpiresAt = Instant.now().plusSeconds(inviteTokenExpirySeconds)
            staffGroupId = request.staffGroupId
            status = "Pending"
            statusReason = "Invitation sent"
        }

        val savedUser = userRepository.save(user)

        // Sync junction table so staff_group_members is the single source of membership
        val groupId = savedUser.staffGroupId
        if (groupId != null) {
            val group = staffGroupRepository.findById(groupId).orElse(null)
            if (group != null) {
                staffGroupMemberRepository.save(StaffGroupMember().apply {
                    this.group = group
                    this.userId = savedUser.id
                    this.tenantId = tenantId
                    this.joinedAt = Instant.now()
                })
            }
        }

        val currentUser = SecurityContextHolder.getContext().authentication?.principal as? CustomUserDetails
        if (currentUser != null) {
            auditService.log(
                tenantId = tenantId,
                userId = currentUser.id,
                action = AuditAction.CREATE,
                entityType = "User",
                entityId = savedUser.id,
                description = "Invited user: ${savedUser.email} with role ${savedUser.role}"
            )
        }

        try {
            val inviteLink = "$frontendUrl/invite/$inviteToken"
            val currentUserEntity = currentUser?.let { userRepository.findById(it.id).orElse(null) }
            val inviterName = currentUserEntity?.let { "${it.firstName} ${it.lastName}" } ?: "Your organization admin"
            val orgName = tenantRepository.findById(tenantId).orElse(null)?.name ?: "your organization"
            emailService.sendInviteEmail(
                tenantId = tenantId,
                to = request.email,
                userName = "${request.firstName} ${request.lastName}",
                inviterName = inviterName,
                orgName = orgName,
                inviteLink = inviteLink,
                role = request.role.name.replace("_", " ").lowercase()
                    .replaceFirstChar { it.uppercase() }
            )
            log.info("Invite email sent to {}", request.email)
        } catch (e: org.springframework.mail.MailException) {
            log.warn("Failed to send invite email to {}", request.email, e)
        } catch (e: Exception) {
            log.warn("Unexpected failure sending invite email to {}", request.email, e)
        }

        return savedUser.toResponse()
    }

    @Transactional
    fun acceptInvite(request: AcceptInviteRequest): AuthResponse {
        val user = userRepository.findByInviteToken(request.token)
            ?: throw BadRequestException("Invalid invite token")

        if (user.inviteTokenExpiresAt?.isBefore(Instant.now()) == true) {
            throw BadRequestException("Invite token has expired")
        }

        // Activate user (passwordless — no password to set)
        user.isActive = true
        user.status = "Active"
        user.statusReason = null
        user.inviteToken = null
        user.inviteTokenExpiresAt = null
        if (!request.firstName.isNullOrBlank()) user.firstName = request.firstName
        if (!request.lastName.isNullOrBlank()) user.lastName = request.lastName
        user.lastLoginAt = Instant.now()

        val savedUser = userRepository.save(user)

        val tenant = tenantRepository.findById(savedUser.tenantId!!)
            .orElseThrow { BadRequestException("Tenant not found") }

        auditService.log(
            tenantId = savedUser.tenantId!!,
            userId = savedUser.id!!,
            action = AuditAction.UPDATE,
            entityType = "User",
            entityId = savedUser.id,
            description = "User accepted invite and activated account: ${savedUser.email}"
        )

        // Auto-login: return tokens
        val accessToken = jwtTokenProvider.generateAccessToken(
            savedUser.id!!, savedUser.tenantId!!, savedUser.email!!, savedUser.role!!.name
        )
        val refreshToken = jwtTokenProvider.generateRefreshToken(savedUser.id!!, savedUser.tenantId!!)

        return AuthResponse(
            accessToken = accessToken,
            refreshToken = refreshToken,
            expiresIn = jwtTokenProvider.getExpiryMs(),
            user = savedUser.toResponse(),
            tenant = tenant.toSummary()
        )
    }

    @Transactional(readOnly = true)
    fun getCurrentUser(userId: UUID): UserResponse {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }
        return user.toResponse()
    }

    @Transactional
    fun removeFromGroup(userIds: List<UUID>, tenantId: UUID, actorId: UUID): Int {
        var count = 0
        for (uid in userIds) {
            val user = userRepository.findById(uid).orElse(null) ?: continue
            if (user.tenantId != tenantId) continue
            val userGroupId = user.staffGroupId ?: continue
            // Remove from junction table first
            val junctionRow = staffGroupMemberRepository.findByGroupIdAndUserId(userGroupId, uid)
            if (junctionRow != null) staffGroupMemberRepository.delete(junctionRow)
            user.staffGroupId = null
            userRepository.save(user)
            count++
        }
        if (count > 0) {
            auditService.log(
                tenantId = tenantId, userId = actorId,
                action = AuditAction.UPDATE, entityType = "User",
                entityId = null,
                description = "Removed $count user(s) from their staff group"
            )
        }
        return count
    }

    @Transactional
    fun deleteUser(userId: UUID, tenantId: UUID, actorId: UUID) {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }
        if (user.tenantId != tenantId) throw ResourceNotFoundException("User not found")
        if (user.id == actorId) throw BadRequestException("You cannot delete your own account from here")
        if (user.role == Role.OWNER) throw BadRequestException("Cannot delete an owner account")
        if (user.staffGroupId != null) throw BadRequestException("Remove user from their group before deleting")

        userRepository.delete(user)

        auditService.log(
            tenantId = tenantId, userId = actorId,
            action = AuditAction.DELETE, entityType = "User",
            entityId = userId,
            description = "Deleted user: ${user.email}"
        )
    }

    @Transactional
    fun disableUser(userId: UUID, tenantId: UUID, actorId: UUID, reason: String?): UserResponse {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }
        if (user.tenantId != tenantId) throw ResourceNotFoundException("User not found")
        if (user.id == actorId) throw BadRequestException("You cannot disable your own account")
        if (user.role == Role.OWNER) throw BadRequestException("Cannot disable an owner account")
        if (!user.isActive && user.status == "Suspended") throw BadRequestException("User is already disabled")

        user.isActive = false
        user.status = "Suspended"
        user.statusReason = reason ?: "Disabled by administrator"
        val saved = userRepository.save(user)

        auditService.log(
            tenantId = tenantId,
            userId = actorId,
            action = AuditAction.UPDATE,
            entityType = "User",
            entityId = userId,
            description = "Disabled staff member: ${saved.email} — ${saved.statusReason}"
        )

        return saved.toResponse()
    }

    @Transactional
    fun enableUser(userId: UUID, tenantId: UUID, actorId: UUID): UserResponse {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }
        if (user.tenantId != tenantId) throw ResourceNotFoundException("User not found")
        if (user.isActive && user.status == "Active") throw BadRequestException("User is already active")

        user.isActive = true
        user.status = "Active"
        user.statusReason = null
        val saved = userRepository.save(user)

        auditService.log(
            tenantId = tenantId,
            userId = actorId,
            action = AuditAction.UPDATE,
            entityType = "User",
            entityId = userId,
            description = "Re-enabled staff member: ${saved.email}"
        )

        return saved.toResponse()
    }

    @Transactional
    fun updateProfile(userId: UUID, phone: String?): UserResponse {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }

        user.phone = phone?.trim()?.ifBlank { null }
        val savedUser = userRepository.save(user)

        auditService.log(
            tenantId = savedUser.tenantId!!,
            userId = savedUser.id!!,
            action = AuditAction.UPDATE,
            entityType = "User",
            entityId = savedUser.id,
            description = "User updated profile"
        )

        return savedUser.toResponse()
    }
}
