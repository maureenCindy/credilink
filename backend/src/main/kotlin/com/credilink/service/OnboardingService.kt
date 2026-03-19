package com.credilink.service

import com.credilink.dto.request.*
import com.credilink.entity.StaffGroup
import com.credilink.entity.StaffGroupMember
import com.credilink.enums.AuditAction
import com.credilink.enums.Role
import com.credilink.exception.BadRequestException
import com.credilink.repository.StaffGroupMemberRepository
import com.credilink.repository.StaffGroupRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class OnboardingService(
    private val tenantRepository: TenantRepository,
    private val staffGroupRepository: StaffGroupRepository,
    private val staffGroupMemberRepository: StaffGroupMemberRepository,
    private val userRepository: UserRepository,
    private val emailService: EmailService,
    private val auditService: AuditService,
    @Value("\${app.frontend-url:http://localhost:5173}") private val frontendUrl: String,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun saveWorkspace(tenantId: UUID, userId: UUID, request: OnboardingWorkspaceRequest) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()

        tenant.apply {
            name = request.organisationName
            country = request.country
            timezone = request.timezone
            preferredCurrency = request.currency
            notificationChannel = request.notificationChannel
            dateFormat = request.dateFormat
            numberFormat = request.numberFormat
            request.brandColor?.let { brandColor = it }
            request.logoUrl?.let { logoUrl = it.ifBlank { null } }
        }
        tenantRepository.save(tenant)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.UPDATE, entityType = "Tenant",
            entityId = tenantId, description = "Onboarding: workspace configured",
        )
    }

    @Transactional
    fun saveAgreement(tenantId: UUID, userId: UUID, request: OnboardingAgreementRequest) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        tenant.agreementMode = request.agreementMode
        tenant.allowExternalUpload = request.allowExternalUpload
        tenantRepository.save(tenant)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.UPDATE, entityType = "Tenant",
            entityId = tenantId, description = "Onboarding: agreement mode set to ${request.agreementMode}",
        )
    }

    @Transactional
    fun saveStaffGroups(tenantId: UUID, userId: UUID, request: OnboardingStaffGroupsRequest) {
        // Clear user → staff_group FK references before replacing groups
        userRepository.clearStaffGroupAssignments(tenantId)

        // Replace all existing groups for this tenant (onboarding is a full sync)
        val existing = staffGroupRepository.findByTenantId(tenantId)
        staffGroupRepository.deleteAll(existing)

        for (payload in request.groups) {
            if (staffGroupRepository.existsByNameAndTenantId(payload.name, tenantId)) {
                throw BadRequestException("Duplicate group name: ${payload.name}")
            }

            val group = StaffGroup().apply {
                this.tenantId = tenantId
                name = payload.name
                description = payload.description
                colour = payload.colour
                isSystem = payload.isSystem
                featureAccess = StaffGroupService.toFeatureAccessMap(payload.featureAccess)
                fieldVisibility = payload.fieldVisibility
            }
            staffGroupRepository.save(group)
        }

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.UPDATE, entityType = "StaffGroup",
            entityId = null, description = "Onboarding: saved ${request.groups.size} staff group(s)",
        )
    }

    @Transactional
    fun sendInvitations(tenantId: UUID, userId: UUID, request: OnboardingInviteRequest) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val owner = userRepository.findById(userId).orElse(null)
        val inviterName = owner?.let { "${it.firstName} ${it.lastName}" } ?: "Your team"
        val orgName = tenant.name ?: "Your organization"
        val groups = staffGroupRepository.findByTenantId(tenantId)
        val groupsByName = groups.associateBy { it.name }

        for (invitee in request.invitees) {
            if (userRepository.existsByEmailAndTenantId(invitee.email, tenantId)) {
                log.warn("Skipping duplicate invite for ${invitee.email}")
                continue
            }

            val staffGroup = groupsByName[invitee.group]
            val nameParts = invitee.fullName.split(" ", limit = 2)
            val firstName = nameParts.getOrElse(0) { "" }
            val lastName = nameParts.getOrElse(1) { "" }

            val inviteToken = UUID.randomUUID().toString()
            val user = com.credilink.entity.User().apply {
                this.tenantId = tenantId
                email = invitee.email
                this.firstName = firstName
                this.lastName = lastName
                role = Role.STAFF
                isActive = false
                status = "Pending"
                statusReason = "Invitation sent"
                this.inviteToken = inviteToken
                staffGroup?.id?.let { this.staffGroupId = it }
            }
            val savedUser = userRepository.save(user)

            // Sync junction table so staff_group_members is the single source of membership
            if (staffGroup != null) {
                staffGroupMemberRepository.save(StaffGroupMember().apply {
                    this.group = staffGroup
                    this.userId = savedUser.id
                    this.tenantId = tenantId
                    this.joinedAt = java.time.Instant.now()
                })
            }

            try {
                emailService.sendInviteEmail(
                    tenantId = tenantId,
                    to = invitee.email, userName = firstName,
                    inviterName = inviterName, orgName = orgName,
                    inviteLink = "$frontendUrl/invite/$inviteToken",
                    role = "Staff",
                )
            } catch (e: Exception) {
                log.error("Failed to send invite email to ${invitee.email}", e)
            }
        }

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.CREATE, entityType = "User",
            entityId = null, description = "Onboarding: invited ${request.invitees.size} staff member(s)",
        )
    }

    @Transactional
    fun completeOnboarding(tenantId: UUID, userId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        tenant.onboardingCompleted = true
        tenantRepository.save(tenant)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.UPDATE, entityType = "Tenant",
            entityId = tenantId, description = "Onboarding completed",
        )
    }
}
