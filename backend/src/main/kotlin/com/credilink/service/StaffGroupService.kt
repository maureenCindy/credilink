package com.credilink.service

import com.credilink.dto.request.CreateStaffGroupRequest
import com.credilink.dto.request.EntityAccessPayload
import com.credilink.dto.request.UpdateStaffGroupRequest
import com.credilink.dto.response.StaffGroupResponse
import com.credilink.entity.StaffGroup
import com.credilink.entity.StaffGroupMember
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.exception.BadRequestException
import com.credilink.permission.PermissionRegistry
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.StaffGroupMemberRepository
import com.credilink.repository.StaffGroupRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class StaffGroupService(
    private val staffGroupRepository: StaffGroupRepository,
    private val staffGroupMemberRepository: StaffGroupMemberRepository,
    private val userRepository: UserRepository,
    private val auditService: AuditService,
) {

    @Transactional(readOnly = true)
    fun getGroups(tenantId: UUID): List<StaffGroupResponse> {
        return staffGroupRepository.findByTenantId(tenantId).map { enrichGroupResponse(it) }
    }

    @Transactional(readOnly = true)
    fun getGroup(id: UUID, tenantId: UUID): StaffGroupResponse {
        val group = findByIdAndTenant(id, tenantId)
        return enrichGroupResponse(group)
    }

    @Transactional
    fun createGroup(tenantId: UUID, request: CreateStaffGroupRequest, userId: UUID): StaffGroupResponse {
        requireUniqueName(request.name, tenantId)
        validateGroupPermissions(request.featureAccess)

        val group = StaffGroup().apply {
            this.tenantId = tenantId
            name = request.name
            description = request.description
            colour = request.colour
            isSystem = request.isSystem
            featureAccess = toFeatureAccessMap(request.featureAccess)
            fieldVisibility = request.fieldVisibility
        }
        val saved = staffGroupRepository.save(group)

        addMembersToGroup(saved, request.memberIds.map { UUID.fromString(it) }, tenantId)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.CREATE, entityType = "StaffGroup",
            entityId = saved.id, description = "Created staff group: ${saved.name}",
        )

        return enrichGroupResponse(staffGroupRepository.findByIdAndTenantId(saved.id!!, tenantId)
            ?: throw IllegalStateException("Staff group not found after save"))
    }

    @Transactional
    fun updateGroup(id: UUID, tenantId: UUID, request: UpdateStaffGroupRequest, userId: UUID): StaffGroupResponse {
        val group = findByIdAndTenant(id, tenantId)

        if (group.name != request.name) {
            requireUniqueName(request.name, tenantId)
        }

        validateGroupPermissions(request.featureAccess)

        group.apply {
            name = request.name
            description = request.description
            colour = request.colour
            featureAccess = toFeatureAccessMap(request.featureAccess)
            fieldVisibility = request.fieldVisibility
        }
        staffGroupRepository.save(group)

        staffGroupMemberRepository.deleteByGroupId(id)
        group.members.clear()
        addMembersToGroup(group, request.memberIds.map { UUID.fromString(it) }, tenantId)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.UPDATE, entityType = "StaffGroup",
            entityId = group.id, description = "Updated staff group: ${group.name}",
        )

        return enrichGroupResponse(staffGroupRepository.findByIdAndTenantId(id, tenantId)
            ?: throw IllegalStateException("Staff group not found after update"))
    }

    @Transactional
    fun deleteGroup(id: UUID, tenantId: UUID, userId: UUID) {
        val group = findByIdAndTenant(id, tenantId)

        if (group.isSystem) {
            throw BadRequestException("System groups cannot be deleted")
        }

        val assignedUsers = userRepository.countByStaffGroupIdAndTenantId(id, tenantId)
        val groupMembers = staffGroupMemberRepository.countByGroupId(id)
        if (assignedUsers > 0 || groupMembers > 0) {
            throw BadRequestException("Cannot delete a group that has members. Remove all members first.")
        }

        staffGroupRepository.delete(group)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.DELETE, entityType = "StaffGroup",
            entityId = id, description = "Deleted staff group: ${group.name}",
        )
    }

    @Transactional(readOnly = true)
    fun getGroupMembers(groupId: UUID): List<UUID> {
        return staffGroupMemberRepository.findByGroupId(groupId).mapNotNull { it.userId }
    }

    @Transactional(readOnly = true)
    fun isUserInGroup(userId: UUID, groupId: UUID): Boolean {
        return staffGroupMemberRepository.existsByGroupMembership(groupId, userId)
    }

    private fun findByIdAndTenant(id: UUID, tenantId: UUID): StaffGroup {
        return staffGroupRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Staff group not found")
    }

    private fun requireUniqueName(name: String, tenantId: UUID) {
        if (staffGroupRepository.existsByNameAndTenantId(name, tenantId)) {
            throw BadRequestException("A group with this name already exists")
        }
    }

    private fun addMembersToGroup(group: StaffGroup, memberIds: List<UUID>, tenantId: UUID) {
        for (memberId in memberIds) {
            val member = StaffGroupMember().apply {
                this.group = group
                this.userId = memberId
                this.tenantId = tenantId
                this.joinedAt = Instant.now()
            }
            staffGroupMemberRepository.save(member)

            // Keep users.staff_group_id in sync
            val user = userRepository.findById(memberId).orElse(null)
            if (user != null && user.tenantId == tenantId) {
                user.staffGroupId = group.id
                userRepository.save(user)
            }
        }
    }

    private fun enrichGroupResponse(group: StaffGroup): StaffGroupResponse {
        val memberUserIds = group.members.mapNotNull { it.userId }
        val usersMap: Map<UUID, User> = if (memberUserIds.isNotEmpty()) {
            userRepository.findAllById(memberUserIds).associateBy { it.id!! }
        } else {
            emptyMap()
        }
        val assignedCount = userRepository.countByStaffGroupIdAndTenantId(group.id!!, group.tenantId!!)
        return group.toResponse(usersMap, assignedCount)
    }

    private fun validateGroupPermissions(featureAccess: Map<String, EntityAccessPayload>) {
        for ((entity, access) in featureAccess) {
            if (!access.enabled) continue

            val def = PermissionRegistry.getEntityDef(entity)
                ?: throw BadRequestException("Unknown entity: $entity")

            val validActions = def.actions.map { it.key }.toSet()
            val unknownActions = access.actions.toSet() - validActions
            if (unknownActions.isNotEmpty()) {
                throw BadRequestException("Unknown actions for $entity: $unknownActions")
            }

            val violations = PermissionRegistry.validateActionDeps(entity, access.actions)
            if (violations.isNotEmpty()) {
                throw BadRequestException("Dependency violations for $entity: ${violations.joinToString()}")
            }
        }
    }

    companion object {
        fun toFeatureAccessMap(payload: Map<String, EntityAccessPayload>): Map<String, Map<String, Any>> {
            return payload.mapValues { (_, v) ->
                mapOf("enabled" to v.enabled, "actions" to v.actions)
            }
        }
    }
}
