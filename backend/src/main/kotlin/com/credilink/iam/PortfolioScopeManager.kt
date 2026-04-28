package com.credilink.iam

import dev.mpofusindie.iam.dto.CreateActionRequest
import dev.mpofusindie.iam.dto.CreatePermissionRequest
import dev.mpofusindie.iam.dto.CreateResourceRequest
import dev.mpofusindie.iam.dto.CreateRoleRequest
import dev.mpofusindie.iam.model.ActionCategory
import dev.mpofusindie.iam.model.Scope
import dev.mpofusindie.iam.service.ActionService
import dev.mpofusindie.iam.service.PermissionService
import dev.mpofusindie.iam.service.ResourceService
import dev.mpofusindie.iam.service.RoleService
import dev.mpofusindie.iam.service.ScopeService
import jakarta.persistence.EntityManager
import org.slf4j.LoggerFactory
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionTemplate
import java.util.UUID

/**
 * Bridges RepayIntel portfolios to IAM scoped RBAC.
 *
 * - Creates IAM scopes when portfolios are created
 * - Seeds IAM resources, actions, roles, and permissions per tenant
 * - Assigns/removes scoped roles when portfolio membership changes
 */
@Service
class PortfolioScopeManager(
    private val scopeService: ScopeService,
    private val roleService: RoleService,
    private val resourceService: ResourceService,
    private val actionService: ActionService,
    private val permissionService: PermissionService,
    private val txTemplate: TransactionTemplate,
    private val entityManager: EntityManager,
    private val spiUserResolver: dev.mpofusindie.iam.service.SpiUserResolver
) {
    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        const val SCOPE_TYPE = "portfolio"

        // ROLE_MAP used to be hardcoded (Admin/Finance/Loan Officer). The mapping now lives on
        // portfolio_roles.iam_role_name so the Owner can create custom roles and each gets its
        // own IAM companion role. Keep these constants only as the *seed-time* names for
        // backwards compatibility with existing tenants whose iam_role_name was backfilled to
        // these strings; new custom roles use generateIamRoleName() instead.
        const val LEGACY_ADMIN_IAM_NAME = "portfolio-admin"
        const val LEGACY_FINANCE_IAM_NAME = "portfolio-finance"
        const val LEGACY_LOAN_OFFICER_IAM_NAME = "portfolio-loan-officer"

        /** Mints a stable, unique IAM role name for a newly-created portfolio role. */
        fun generateIamRoleName(): String = "portfolio-role-${UUID.randomUUID().toString().take(8)}"

        val RESOURCES = mapOf(
            "loans" to "Loans",
            "lenders" to "Lenders",
            "repayments" to "Repayments",
            "payments" to "Payments",
            "tasks" to "Tasks",
            "reports" to "Reports",
            "analytics" to "Analytics",
            "auditlogs" to "Audit Logs",
            "settings" to "Portfolio Settings",
            "members" to "Members"
        )

        /** Fields per resource: code → (displayName, isSensitive) */
        val RESOURCE_FIELDS: Map<String, List<Triple<String, String, Boolean>>> = mapOf(
            "lenders" to listOf(
                Triple("firstName", "First Name", false),
                Triple("surname", "Surname", false),
                Triple("companyName", "Company Name", false),
                Triple("email", "Email", true),
                Triple("phone", "Phone", true),
                Triple("idNumber", "ID / Registration No.", true),
                Triple("bankAccount", "Bank Account", true),
                Triple("address", "Address", true),
                Triple("notes", "Notes", false),
                Triple("nokName", "Next of Kin — Name", true),
                Triple("nokPhone", "Next of Kin — Phone", true),
                Triple("nokEmail", "Next of Kin — Email", true),
                Triple("nokRelationship", "Next of Kin — Relationship", false),
                Triple("nokAddress", "Next of Kin — Address", true),
            ),
            "loans" to listOf(
                Triple("lenderName", "Lender Name", false),
                Triple("principalAmount", "Principal Amount", false),
                Triple("interestRate", "Interest Rate", false),
                Triple("maturityAmount", "Maturity Amount", false),
                Triple("monthlyRepayment", "Monthly Repayment", false),
                Triple("disbursementDate", "Disbursement Date", false),
                Triple("maturityDate", "Maturity Date", false),
                Triple("notes", "Notes", false),
            ),
            "repayments" to listOf(
                Triple("expectedAmount", "Expected Amount", false),
                Triple("actualAmountPaid", "Actual Amount Paid", false),
                Triple("paymentDate", "Payment Date", false),
                Triple("outstandingBalance", "Outstanding Balance", false),
            ),
        )

        val ACTIONS = mapOf(
            "read" to Pair("Read", ActionCategory.CRUD),
            "create" to Pair("Create", ActionCategory.CRUD),
            "update" to Pair("Update", ActionCategory.CRUD),
            "delete" to Pair("Delete", ActionCategory.CRUD),
            "export" to Pair("Export", ActionCategory.CROSS_CUTTING),
            "submit_for_approval" to Pair("Submit for Approval", ActionCategory.WORKFLOW),
            "approve" to Pair("Approve", ActionCategory.WORKFLOW),
            "reject" to Pair("Reject", ActionCategory.WORKFLOW),
            "activate" to Pair("Activate", ActionCategory.WORKFLOW),
            "mark_defaulted" to Pair("Mark Defaulted", ActionCategory.WORKFLOW),
            "write_off" to Pair("Write Off", ActionCategory.WORKFLOW),
            "close" to Pair("Close", ActionCategory.WORKFLOW),
            "invite" to Pair("Invite", ActionCategory.WORKFLOW),
            "change_role" to Pair("Change Role", ActionCategory.WORKFLOW),
        )

        val ROLE_PERMISSIONS = mapOf(
            "portfolio-admin" to listOf(
                // Loans — full lifecycle control
                "loans:read", "loans:create", "loans:update", "loans:delete", "loans:export",
                "loans:submit_for_approval", "loans:approve", "loans:reject",
                "loans:activate", "loans:mark_defaulted", "loans:write_off", "loans:close",
                // Lenders
                "lenders:read", "lenders:create", "lenders:update", "lenders:delete", "lenders:export",
                // Repayments & Payments
                "repayments:read", "repayments:create", "repayments:export",
                "payments:read", "payments:create", "payments:update", "payments:delete", "payments:approve", "payments:reject", "payments:export",
                // Tasks
                "tasks:read", "tasks:create", "tasks:update", "tasks:delete",
                // Reports & Analytics
                "reports:read", "reports:export",
                "analytics:read",
                "auditlogs:read",
                // Settings & Members
                "settings:read", "settings:update",
                "members:read", "members:invite", "members:delete", "members:change_role"
            ),
            "portfolio-finance" to listOf(
                // Loans — can approve, activate, close but not create or mark defaulted
                "loans:read", "loans:update", "loans:export",
                "loans:approve", "loans:reject", "loans:activate", "loans:close",
                "lenders:read",
                "repayments:read", "repayments:create", "repayments:export",
                "payments:read", "payments:create", "payments:approve", "payments:reject", "payments:export",
                "reports:read", "reports:export"
            ),
            "portfolio-loan-officer" to listOf(
                // Loans — can create and submit for approval, but not approve
                "loans:read", "loans:create", "loans:update",
                "loans:submit_for_approval", "loans:activate",
                "lenders:read", "lenders:create", "lenders:update",
                "repayments:read", "repayments:create",
                "payments:read", "payments:create",
                "tasks:read", "tasks:create", "tasks:update"
            ),
            "portfolio-auditor" to listOf(
                "loans:read",
                "lenders:read",
                "repayments:read",
                "payments:read",
                "reports:read", "reports:export",
                "analytics:read",
                "auditlogs:read"
            ),
            "portfolio-viewer" to listOf(
                "loans:read",
                "lenders:read"
            )
        )
    }

    @Transactional
    fun ensureScope(tenantId: UUID, portfolioId: UUID, portfolioName: String): Scope {
        val existing = scopeService.findByExternalId(tenantId, SCOPE_TYPE, portfolioId.toString())
        if (existing != null) return existing

        val scope = scopeService.createScope(tenantId, SCOPE_TYPE, portfolioId.toString(), portfolioName)
        log.info("Created IAM scope for portfolio {} (scope={})", portfolioId, scope.id)
        return scope
    }

    /**
     * Seeds IAM resources, actions, roles, permissions for a tenant.
     * Each create runs in its own transaction so duplicates don't poison the batch.
     */
    fun ensureRoles(tenantId: UUID) {
        // Ensure IAM tenant shadow exists before creating resources/roles
        try {
            spiUserResolver.resolveTenantById(tenantId)
        } catch (e: Exception) {
            log.debug("IAM tenant shadow creation: {}", e.message)
        }

        val resourceIds = mutableMapOf<String, UUID>()
        for ((code, displayName) in RESOURCES) {
            ensureInTx { ensureResource(tenantId, code, displayName) }?.let { resourceIds[code] = it }
        }

        // Register fields on resources
        for ((resourceCode, fields) in RESOURCE_FIELDS) {
            val resourceId = resourceIds[resourceCode] ?: continue
            for ((fieldCode, fieldName, isSensitive) in fields) {
                ensureInTx { ensureResourceField(resourceId, fieldCode, fieldName, isSensitive) }
            }
        }

        val actionIds = mutableMapOf<String, UUID>()
        for ((code, pair) in ACTIONS) {
            ensureInTx { ensureAction(tenantId, code, pair.first, pair.second) }?.let { actionIds[code] = it }
        }

        for ((iamRoleName, permList) in ROLE_PERMISSIONS) {
            val roleId = ensureInTx { ensureRole(tenantId, iamRoleName) } ?: continue

            for (permKey in permList) {
                val (resourceCode, actionCode) = permKey.split(":")
                val resourceId = resourceIds[resourceCode] ?: continue
                val actionId = actionIds[actionCode] ?: continue
                val permId = ensureInTx { ensurePermission(tenantId, resourceId, actionId) } ?: continue
                ensureInTx { ensureRolePermission(tenantId, roleId, permId) }
            }
        }

        log.info("IAM resources/actions/roles/permissions ensured for tenant {}", tenantId)
    }

    /** Runs a block in its own transaction, returns null if it fails */
    private fun <T> ensureInTx(block: () -> T?): T? = try {
        txTemplate.execute { block() }
    } catch (e: Exception) {
        null
    }

    /**
     * Caller passes the IAM role name directly (looked up from portfolio_roles.iam_role_name) —
     * the legacy hardcoded ROLE_MAP indirection is gone. Custom roles get their iam_role_name at
     * creation; existing rows were backfilled via V31 migration.
     *
     * REQUIRES_NEW: IAM library calls have their own @Transactional layer; if they throw mid-call
     * the inner tx is marked rollback-only. Without REQUIRES_NEW, that poisoned state propagates
     * to the caller's tx and triggers UnexpectedRollbackException at commit. Running in a fresh
     * tx isolates IAM failures from the caller's domain writes.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun assignScopedRole(tenantId: UUID, portfolioId: UUID, userId: UUID, iamRoleName: String) {
        val scope = scopeService.findByExternalId(tenantId, SCOPE_TYPE, portfolioId.toString())
            ?: throw IllegalStateException("No IAM scope for portfolio $portfolioId")
        val roleId = findRoleIdByName(tenantId, iamRoleName)
            ?: throw IllegalStateException("IAM role '$iamRoleName' not found")

        try {
            scopeService.assignRoleInScope(userId, roleId, scope.id!!)
            log.info("Assigned IAM role '{}' to user {} in scope {}", iamRoleName, userId, scope.id)
        } catch (e: Exception) {
            log.debug("Scoped role assignment skipped (likely duplicate): {}", e.message)
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun removeScopedRole(tenantId: UUID, portfolioId: UUID, userId: UUID, iamRoleName: String) {
        val scope = scopeService.findByExternalId(tenantId, SCOPE_TYPE, portfolioId.toString()) ?: return
        val roleId = findRoleIdByName(tenantId, iamRoleName) ?: return
        try {
            scopeService.removeRoleFromScope(userId, roleId, scope.id!!)
        } catch (e: Exception) {
            log.warn("Failed to remove scoped role: {}", e.message)
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun reassignScopedRole(tenantId: UUID, portfolioId: UUID, userId: UUID, oldIamRoleName: String, newIamRoleName: String) {
        removeScopedRole(tenantId, portfolioId, userId, oldIamRoleName)
        assignScopedRole(tenantId, portfolioId, userId, newIamRoleName)
    }

    /** Creates an IAM role (idempotent) at runtime when a new portfolio role is created. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun createIamRoleForPortfolioRole(tenantId: UUID, iamRoleName: String): UUID {
        return ensureInTx { ensureRole(tenantId, iamRoleName) }
            ?: throw IllegalStateException("Failed to create IAM role $iamRoleName for tenant $tenantId")
    }

    /** Removes an IAM role and any role-permission rows pointing at it (best-effort). */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun deleteIamRole(tenantId: UUID, iamRoleName: String) {
        val roleId = findRoleIdByName(tenantId, iamRoleName) ?: return
        try {
            entityManager.createNativeQuery(
                "DELETE FROM iam_role_permissions WHERE role_id = :rid"
            ).setParameter("rid", roleId).executeUpdate()
            entityManager.createNativeQuery(
                "DELETE FROM iam_roles WHERE id = :rid"
            ).setParameter("rid", roleId).executeUpdate()
            log.info("Deleted IAM role '{}' for tenant {}", iamRoleName, tenantId)
        } catch (e: Exception) {
            log.warn("Failed to delete IAM role '{}': {}", iamRoleName, e.message)
        }
    }

    /**
     * All ensure* methods use native SQL with ON CONFLICT DO NOTHING
     * to avoid @Transactional rollback-only issues from IAM's service layer.
     */
    private fun ensureResource(tenantId: UUID, code: String, displayName: String): UUID? {
        val id = UUID.randomUUID()
        entityManager.createNativeQuery(
            "INSERT INTO iam_resources (id, tenant_id, code, display_name, is_active, version, created_at, updated_at) " +
            "VALUES (:id, :tid, :code, :name, true, 0, now(), now()) ON CONFLICT (tenant_id, code) DO NOTHING"
        ).setParameter("id", id).setParameter("tid", tenantId)
         .setParameter("code", code).setParameter("name", displayName)
         .executeUpdate()

        @Suppress("UNCHECKED_CAST")
        val result = entityManager.createNativeQuery(
            "SELECT id FROM iam_resources WHERE tenant_id = :tid AND code = :code"
        ).setParameter("tid", tenantId).setParameter("code", code).resultList as List<UUID>
        return result.firstOrNull()
    }

    private fun ensureResourceField(resourceId: UUID, code: String, displayName: String, isSensitive: Boolean): UUID? {
        val id = UUID.randomUUID()
        entityManager.createNativeQuery(
            "INSERT INTO iam_resource_fields (id, resource_id, code, display_name, is_sensitive, created_at) " +
            "VALUES (:id, :rid, :code, :name, :sensitive, now()) ON CONFLICT (resource_id, code) DO NOTHING"
        ).setParameter("id", id).setParameter("rid", resourceId)
         .setParameter("code", code).setParameter("name", displayName)
         .setParameter("sensitive", isSensitive)
         .executeUpdate()

        @Suppress("UNCHECKED_CAST")
        val result = entityManager.createNativeQuery(
            "SELECT id FROM iam_resource_fields WHERE resource_id = :rid AND code = :code"
        ).setParameter("rid", resourceId).setParameter("code", code).resultList as List<UUID>
        return result.firstOrNull()
    }

    private fun ensureAction(@Suppress("UNUSED_PARAMETER") tenantId: UUID, code: String, displayName: String, category: ActionCategory): UUID? {
        val id = UUID.randomUUID()
        entityManager.createNativeQuery(
            "INSERT INTO iam_actions (id, code, display_name, category, created_at) " +
            "VALUES (:id, :code, :name, :cat, now()) ON CONFLICT (code) DO NOTHING"
        ).setParameter("id", id).setParameter("code", code)
         .setParameter("name", displayName).setParameter("cat", category.name)
         .executeUpdate()

        @Suppress("UNCHECKED_CAST")
        val result = entityManager.createNativeQuery(
            "SELECT id FROM iam_actions WHERE code = :code"
        ).setParameter("code", code).resultList as List<UUID>
        return result.firstOrNull()
    }

    private fun ensureRole(tenantId: UUID, name: String): UUID? {
        val id = UUID.randomUUID()
        entityManager.createNativeQuery(
            "INSERT INTO iam_roles (id, tenant_id, name, description, is_system, version, created_at, updated_at) " +
            "VALUES (:id, :tid, :name, :desc, false, 0, now(), now()) ON CONFLICT (tenant_id, name) DO NOTHING"
        ).setParameter("id", id).setParameter("tid", tenantId)
         .setParameter("name", name).setParameter("desc", "Portfolio role: $name")
         .executeUpdate()

        @Suppress("UNCHECKED_CAST")
        val result = entityManager.createNativeQuery(
            "SELECT id FROM iam_roles WHERE tenant_id = :tid AND name = :name"
        ).setParameter("tid", tenantId).setParameter("name", name).resultList as List<UUID>
        return result.firstOrNull()
    }

    private fun ensurePermission(tenantId: UUID, resourceId: UUID, actionId: UUID): UUID? {
        val id = UUID.randomUUID()
        entityManager.createNativeQuery(
            "INSERT INTO iam_permissions (id, tenant_id, resource_id, action_id, effect, version, created_at, updated_at) " +
            "VALUES (:id, :tid, :rid, :aid, 'ALLOW', 0, now(), now()) " +
            "ON CONFLICT (tenant_id, resource_id, action_id, resource_field_id) DO NOTHING"
        ).setParameter("id", id).setParameter("tid", tenantId)
         .setParameter("rid", resourceId).setParameter("aid", actionId)
         .executeUpdate()

        @Suppress("UNCHECKED_CAST")
        val result = entityManager.createNativeQuery(
            "SELECT id FROM iam_permissions WHERE tenant_id = :tid AND resource_id = :rid AND action_id = :aid"
        ).setParameter("tid", tenantId).setParameter("rid", resourceId).setParameter("aid", actionId)
         .resultList as List<UUID>
        return result.firstOrNull()
    }

    private fun ensureRolePermission(@Suppress("UNUSED_PARAMETER") tenantId: UUID, roleId: UUID, permId: UUID) {
        entityManager.createNativeQuery(
            "INSERT INTO iam_role_permissions (role_id, permission_id, assigned_at) " +
            "VALUES (:rid, :pid, now()) ON CONFLICT DO NOTHING"
        ).setParameter("rid", roleId).setParameter("pid", permId)
         .executeUpdate()
    }

    private fun findRoleIdByName(tenantId: UUID, name: String): UUID? {
        @Suppress("UNCHECKED_CAST")
        val result = entityManager.createNativeQuery(
            "SELECT id FROM iam_roles WHERE tenant_id = :tid AND name = :name"
        ).setParameter("tid", tenantId).setParameter("name", name).resultList as List<UUID>
        return result.firstOrNull()
    }
}
