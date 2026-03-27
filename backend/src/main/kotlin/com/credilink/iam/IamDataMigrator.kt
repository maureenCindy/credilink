package com.credilink.iam

import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import dev.mpofusindie.iam.dto.CreateRoleRequest
import dev.mpofusindie.iam.repository.RoleRepository
import dev.mpofusindie.iam.service.RoleService
import dev.mpofusindie.iam.service.UserService
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * One-time data migration that creates IAM roles and assigns them to existing users.
 *
 * Runs at ApplicationReady (after both Flyways complete and Hibernate validates).
 * Idempotent — checks for existing roles before creating, checks for existing
 * assignments before assigning. Safe to run on every startup.
 *
 * Order(10): runs after IAM's own seed (Order 0) which creates the default tenant
 * and admin user.
 */
@Component
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "true")
class IamDataMigrator(
    private val appTenantRepository: TenantRepository,
    private val appUserRepository: UserRepository,
    private val iamRoleRepository: RoleRepository,
    private val iamRoleService: RoleService,
    private val iamUserService: UserService,
    private val iamUserRepository: dev.mpofusindie.iam.repository.UserRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @EventListener(ApplicationReadyEvent::class)
    @Order(10)
    @Transactional
    fun migrate() {
        log.info("IAM data migration: checking for pending migrations...")

        val tenants = appTenantRepository.findAll()
        if (tenants.isEmpty()) {
            log.info("No tenants found — skipping IAM data migration")
            return
        }

        var rolesCreated = 0
        var usersAssigned = 0

        for (tenant in tenants) {
            val tenantId = tenant.id ?: continue

            // Step 1: Create IAM roles for this tenant (idempotent)
            val roles = mapOf(
                "OWNER" to "Tenant owner with full access to all features",
                "STAFF" to "Staff member with group-based permissions",
                "LENDER" to "Lender with self-service portal access"
            )

            val roleMap = mutableMapOf<String, UUID>()
            for ((name, description) in roles) {
                val existing = iamRoleRepository.findByTenantIdAndName(tenantId, name)
                if (existing != null) {
                    roleMap[name] = existing.id!!
                } else {
                    val created = iamRoleService.create(tenantId, CreateRoleRequest(name, description))
                    roleMap[name] = created.id
                    rolesCreated++
                    log.debug("Created IAM role '{}' for tenant {}", name, tenantId)
                }
            }

            // Step 2: Assign roles to users (idempotent)
            val users = appUserRepository.findByTenantId(tenantId)
            for (user in users) {
                val userId = user.id ?: continue
                val roleName = user.role?.name ?: "STAFF"
                val roleId = roleMap[roleName] ?: roleMap["STAFF"] ?: continue

                // Check if IAM user exists (shared users table, but IAM might not track all)
                val iamUser = iamUserRepository.findByTenantIdAndEmail(tenantId, user.email ?: continue)
                if (iamUser == null) {
                    log.debug("No IAM user for {} — skipping role assignment", user.email)
                    continue
                }

                // Check if already assigned (avoid duplicate assignment)
                val alreadyAssigned = iamUser.roles.any { it.id == roleId }
                if (!alreadyAssigned) {
                    try {
                        iamUserService.assignRole(tenantId, iamUser.id!!, roleId)
                        usersAssigned++
                        log.debug("Assigned role '{}' to user {}", roleName, user.email)
                    } catch (e: Exception) {
                        log.warn("Failed to assign role '{}' to user {}: {}", roleName, user.email, e.message)
                    }
                }
            }
        }

        if (rolesCreated > 0 || usersAssigned > 0) {
            log.info("IAM data migration complete: {} roles created, {} user-role assignments", rolesCreated, usersAssigned)
        } else {
            log.info("IAM data migration: no changes needed (already up to date)")
        }
    }
}
