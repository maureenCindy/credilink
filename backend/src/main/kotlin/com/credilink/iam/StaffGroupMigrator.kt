package com.credilink.iam

import com.credilink.entity.StaffGroup
import com.credilink.repository.StaffGroupRepository
import com.credilink.repository.TenantRepository
import dev.mpofusindie.iam.dto.CreateGroupRequest
import dev.mpofusindie.iam.dto.CreatePermissionRequest
import dev.mpofusindie.iam.dto.CreateRoleRequest
import dev.mpofusindie.iam.model.PermissionEffect
import dev.mpofusindie.iam.repository.ActionRepository
import dev.mpofusindie.iam.repository.GroupRepository
import dev.mpofusindie.iam.repository.ResourceRepository
import dev.mpofusindie.iam.service.GroupService
import dev.mpofusindie.iam.service.PermissionService
import dev.mpofusindie.iam.service.RoleService
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * Migrates RepayIntel StaffGroups to IAM Groups with matching permissions.
 *
 * For each StaffGroup:
 * 1. Creates an IAM Group with the same name
 * 2. Creates an IAM Role (named "sg_{groupName}") with permissions matching featureAccess
 * 3. Assigns the role to the group
 *
 * Runs at Order(12), after RepayIntelResourceSeeder (Order 11) ensures resources exist.
 * Idempotent — checks for existing groups by name before creating.
 */
@Component
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "true")
class StaffGroupMigrator(
    private val appTenantRepository: TenantRepository,
    private val staffGroupRepository: StaffGroupRepository,
    private val groupService: GroupService,
    private val roleService: RoleService,
    private val permissionService: PermissionService,
    private val iamGroupRepository: GroupRepository,
    private val iamResourceRepository: ResourceRepository,
    private val iamActionRepository: ActionRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @EventListener(ApplicationReadyEvent::class)
    @Order(12)
    @Transactional
    fun migrate() {
        val tenants = appTenantRepository.findAll()
        if (tenants.isEmpty()) return

        var groupsMigrated = 0

        for (tenant in tenants) {
            val tenantId = tenant.id ?: continue
            val staffGroups = staffGroupRepository.findByTenantId(tenantId)

            for (sg in staffGroups) {
                if (migrateStaffGroup(tenantId, sg)) groupsMigrated++
            }
        }

        if (groupsMigrated > 0) {
            log.info("StaffGroup migration: migrated {} groups to IAM", groupsMigrated)
        } else {
            log.info("StaffGroup migration: no new groups to migrate")
        }
    }

    private fun migrateStaffGroup(tenantId: UUID, sg: StaffGroup): Boolean {
        val groupName = sg.name ?: return false

        // Check if already migrated
        val existing = iamGroupRepository.findByTenantIdAndName(tenantId, groupName)
        if (existing != null) {
            log.debug("StaffGroup '{}' already migrated to IAM — skipping", groupName)
            return false
        }

        // 1. Create IAM Group
        val group = groupService.create(tenantId, CreateGroupRequest(
            name = groupName,
            description = sg.description ?: "Migrated from StaffGroup"
        ))

        // 2. Create IAM Role for this group's permissions
        val roleName = "sg_${groupName.lowercase().replace(" ", "_")}"
        val role = roleService.create(tenantId, CreateRoleRequest(
            name = roleName,
            description = "Auto-migrated permissions from StaffGroup: $groupName"
        ))

        // 3. Create permissions from featureAccess JSON
        var permCount = 0
        for ((entityCode, access) in sg.featureAccess) {
            val enabled = access["enabled"] as? Boolean ?: false
            if (!enabled) continue

            val actions = (access["actions"] as? List<*>)?.filterIsInstance<String>() ?: continue
            val resource = iamResourceRepository.findByTenantIdAndCode(tenantId, entityCode) ?: continue

            for (actionName in actions) {
                val action = iamActionRepository.findByCode(actionName) ?: continue
                try {
                    val permission = permissionService.create(tenantId, CreatePermissionRequest(
                        resourceId = resource.id!!,
                        actionId = action.id!!,
                        effect = PermissionEffect.ALLOW
                    ))
                    roleService.assignPermission(tenantId, role.id, permission.id)
                    permCount++
                } catch (e: Exception) {
                    log.debug("Permission already exists or failed: {}/{} — {}", entityCode, actionName, e.message)
                }
            }
        }

        // 4. Assign role to group
        groupService.assignRole(tenantId, group.id, role.id)

        log.info("Migrated StaffGroup '{}': IAM group={}, role={}, permissions={}", groupName, group.id, role.id, permCount)
        return true
    }
}
