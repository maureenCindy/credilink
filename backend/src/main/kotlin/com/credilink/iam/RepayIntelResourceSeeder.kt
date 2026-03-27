package com.credilink.iam

import com.credilink.repository.TenantRepository
import dev.mpofusindie.iam.dto.RegisterResourceRequest
import dev.mpofusindie.iam.service.ResourceService
import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * Registers RepayIntel's domain resources and actions in IAM at startup.
 *
 * Uses IAM's registerIfAbsent — idempotent, safe on every startup.
 * Maps directly from RepayIntel's PermissionRegistry entity/action structure.
 *
 * Order(11): runs after IamDataMigrator (Order 10) which creates roles.
 */
@Component
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "true")
class RepayIntelResourceSeeder(
    private val appTenantRepository: TenantRepository,
    private val resourceService: ResourceService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /** Domain resources and their actions, mirroring PermissionRegistry */
    private val resources = listOf(
        ResourceDef("lenders", "Lenders", listOf(
            "View List", "View Profile", "Create", "Edit", "Export",
            "View Documents", "Upload Documents"
        )),
        ResourceDef("loans", "Loans", listOf(
            "View List", "View Detail", "Create", "Edit", "Change Status",
            "Export", "View Documents", "Upload Documents", "Delete Documents"
        )),
        ResourceDef("repayments", "Repayments", listOf(
            "View Schedule", "Record Payment", "Upload Proof", "View Documents", "Export"
        )),
        ResourceDef("payments", "Payments", listOf(
            "View", "Approve", "Reject", "Export"
        )),
        ResourceDef("tasks", "Tasks", listOf(
            "View Own", "View All", "Create", "Mark Complete"
        )),
        ResourceDef("reports", "Reports", listOf(
            "View", "Export CSV", "Export PDF"
        )),
        ResourceDef("analytics", "Analytics", listOf("View")),
        ResourceDef("auditlogs", "Audit Logs", listOf("View"))
    )

    @EventListener(ApplicationReadyEvent::class)
    @Order(11)
    @Transactional
    fun seed() {
        val tenants = appTenantRepository.findAll()
        if (tenants.isEmpty()) {
            log.info("No tenants found — skipping resource seeding")
            return
        }

        var registered = 0
        for (tenant in tenants) {
            val tenantId = tenant.id ?: continue
            registered += seedForTenant(tenantId)
        }

        if (registered > 0) {
            log.info("IAM resource seeder: registered {} resources across {} tenants", registered, tenants.size)
        } else {
            log.info("IAM resource seeder: all resources already registered")
        }
    }

    private fun seedForTenant(tenantId: UUID): Int {
        var count = 0
        for (res in resources) {
            try {
                resourceService.registerIfAbsent(tenantId, RegisterResourceRequest(
                    code = res.code,
                    displayName = res.displayName,
                    actionCodes = res.actions
                ))
                count++
            } catch (e: Exception) {
                log.warn("Failed to register resource '{}' for tenant {}: {}", res.code, tenantId, e.message)
            }
        }
        return count
    }

    private data class ResourceDef(val code: String, val displayName: String, val actions: List<String>)
}
