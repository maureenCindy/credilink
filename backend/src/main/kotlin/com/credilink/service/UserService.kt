package com.credilink.service

import com.credilink.dto.request.AcceptInviteRequest
import com.credilink.dto.request.InviteUserRequest
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.UserResponse
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.enums.Role
import com.credilink.exception.BadRequestException
import com.credilink.exception.DuplicateResourceException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.UserRepository
import com.credilink.security.CustomUserDetails
import com.credilink.tenant.PlanEnforcementService
import org.springframework.data.domain.Pageable
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class UserService(
    private val userRepository: UserRepository,
    private val passwordEncoder: PasswordEncoder,
    private val planEnforcementService: PlanEnforcementService,
    private val auditService: AuditService
) {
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

        // Validate role - can't invite OWNER
        if (request.role == Role.OWNER) {
            throw BadRequestException("Cannot invite a user with OWNER role")
        }

        val inviteToken = UUID.randomUUID().toString()
        val user = User().apply {
            this.tenantId = tenantId
            email = request.email
            passwordHash = "" // Will be set on invite accept
            firstName = request.firstName
            lastName = request.lastName
            role = request.role
            isActive = false // Activated on invite accept
            this.inviteToken = inviteToken
            inviteTokenExpiresAt = Instant.now().plusSeconds(7 * 24 * 3600) // 7 days
        }

        val savedUser = userRepository.save(user)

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

        // TODO: Send invite email with token
        return savedUser.toResponse()
    }

    @Transactional
    fun acceptInvite(request: AcceptInviteRequest): UserResponse {
        val user = userRepository.findByInviteToken(request.token)
            ?: throw BadRequestException("Invalid invite token")

        if (user.inviteTokenExpiresAt?.isBefore(Instant.now()) == true) {
            throw BadRequestException("Invite token has expired")
        }

        user.passwordHash = passwordEncoder.encode(request.password)
        user.isActive = true
        user.inviteToken = null
        user.inviteTokenExpiresAt = null

        val savedUser = userRepository.save(user)

        auditService.log(
            tenantId = savedUser.tenantId!!,
            userId = savedUser.id!!,
            action = AuditAction.UPDATE,
            entityType = "User",
            entityId = savedUser.id,
            description = "User accepted invite and activated account: ${savedUser.email}"
        )

        return savedUser.toResponse()
    }

    fun getCurrentUser(userId: UUID): UserResponse {
        val user = userRepository.findById(userId)
            .orElseThrow { ResourceNotFoundException("User not found") }
        return user.toResponse()
    }
}
