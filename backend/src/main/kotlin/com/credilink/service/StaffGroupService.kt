package com.credilink.service

import com.credilink.dto.request.CreateStaffGroupRequest
import com.credilink.dto.request.UpdateStaffGroupRequest
import com.credilink.dto.response.StaffGroupResponse
import com.credilink.entity.StaffGroup
import com.credilink.entity.StaffGroupMember
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.exception.BadRequestException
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
    private val auditService: AuditService
) {

    @Transactional(readOnly = true)
    fun getGroups(tenantId: UUID): List<StaffGroupResponse> {
        val groups = staffGroupRepository.findByTenantId(tenantId)
        return groups.map { enrichGroupResponse(it) }
    }

    @Transactional(readOnly = true)
    fun getGroup(id: UUID, tenantId: UUID): StaffGroupResponse {
        val group = staffGroupRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Staff group not found")
        return enrichGroupResponse(group)
    }

    @Transactional
    fun createGroup(tenantId: UUID, request: CreateStaffGroupRequest, userId: UUID): StaffGroupResponse {
        if (staffGroupRepository.existsByNameAndTenantId(request.name, tenantId)) {
            throw BadRequestException("A group with this name already exists")
        }

        val group = StaffGroup().apply {
            this.tenantId = tenantId
            name = request.name
            description = request.description
            setPermissionList(request.permissions)
        }
        val savedGroup = staffGroupRepository.save(group)

        // Add members
        val memberIds = request.memberIds.map { UUID.fromString(it) }
        addMembersToGroup(savedGroup, memberIds, tenantId)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.CREATE,
            entityType = "StaffGroup",
            entityId = savedGroup.id,
            description = "Created staff group: ${savedGroup.name}"
        )

        return enrichGroupResponse(staffGroupRepository.findByIdAndTenantId(savedGroup.id!!, tenantId)!!)
    }

    @Transactional
    fun updateGroup(id: UUID, tenantId: UUID, request: UpdateStaffGroupRequest, userId: UUID): StaffGroupResponse {
        val group = staffGroupRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Staff group not found")

        // Check name uniqueness if changed
        if (group.name != request.name && staffGroupRepository.existsByNameAndTenantId(request.name, tenantId)) {
            throw BadRequestException("A group with this name already exists")
        }

        group.name = request.name
        group.description = request.description
        group.setPermissionList(request.permissions)
        staffGroupRepository.save(group)

        // Sync members: remove existing, add new
        staffGroupMemberRepository.deleteByGroupId(id)
        group.members.clear()

        val memberIds = request.memberIds.map { UUID.fromString(it) }
        addMembersToGroup(group, memberIds, tenantId)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "StaffGroup",
            entityId = group.id,
            description = "Updated staff group: ${group.name}"
        )

        return enrichGroupResponse(staffGroupRepository.findByIdAndTenantId(id, tenantId)!!)
    }

    @Transactional
    fun deleteGroup(id: UUID, tenantId: UUID, userId: UUID) {
        val group = staffGroupRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Staff group not found")

        staffGroupRepository.delete(group)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.DELETE,
            entityType = "StaffGroup",
            entityId = id,
            description = "Deleted staff group: ${group.name}"
        )
    }

    @Transactional(readOnly = true)
    fun getGroupMembers(groupId: UUID): List<UUID> {
        return staffGroupMemberRepository.findByGroupId(groupId).mapNotNull { it.userId }
    }

    @Transactional(readOnly = true)
    fun isUserInGroup(userId: UUID, groupId: UUID): Boolean {
        return staffGroupMemberRepository.existsByGroupIdAndUserId(groupId, userId)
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
        }
    }

    private fun enrichGroupResponse(group: StaffGroup): StaffGroupResponse {
        val memberUserIds = group.members.mapNotNull { it.userId }
        val usersMap: Map<UUID, User> = if (memberUserIds.isNotEmpty()) {
            userRepository.findAllById(memberUserIds).associateBy { it.id!! }
        } else {
            emptyMap()
        }
        return group.toResponse(usersMap)
    }
}
