package com.credilink.service

import com.credilink.entity.PortfolioRole
import com.credilink.exception.ResourceNotFoundException
import com.credilink.iam.PortfolioScopeManager
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.PortfolioRoleRepository
import jakarta.persistence.EntityManager
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

data class RoleResponse(
    val id: String,
    val name: String,
    val description: String?,
    val isSystem: Boolean,
    val permissions: Map<String, Any>
)

data class UpdateRolePermissionsRequest(
    val permissions: Map<String, Any>
)

data class CreateRoleRequest(
    val name: String,
    val description: String? = null,
    /** Optional template key to copy permissions from (REPAYMENTS_OFFICER / LOAN_OFFICER). */
    val templateKey: String? = null,
    /** Direct permissions JSON. Used when templateKey is null. */
    val permissions: Map<String, Any>? = null,
)

data class RenameRoleRequest(
    val name: String? = null,
    val description: String? = null,
)

data class TemplateResponse(
    val key: String,
    val name: String,
    val description: String,
    val permissions: Map<String, Any>,
)

data class ResourceMetadata(
    val key: String,
    val label: String,
    val actions: List<ActionMetadata>,
    val fields: List<FieldMetadata>
)

data class ActionMetadata(
    val key: String,
    val label: String,
    val description: String
)

data class FieldMetadata(
    val key: String,
    val label: String,
    val description: String,
    /** Visibility tiers: hidden, reference, basic, standard, full */
    val defaultTier: String,
    /** Whether this field contains sensitive/PII data (supports masked state) */
    val isSensitive: Boolean = false
)

/**
 * Platform-defined resource/action/field schema.
 *
 * This is the "menu" of what's configurable. The actual per-role permissions
 * are stored as JSONB on portfolio_roles and match this schema's keys.
 *
 * Permission structure stored in JSONB:
 * {
 *   "loans": {
 *     "enabled": true,
 *     "actions": ["View List", "View Detail", "Create", "Edit"],
 *     "fieldVisibility": {
 *       "principalAmount": "standard",
 *       "interestRate": "standard",
 *       "maturityAmount": "full"
 *     }
 *   }
 * }
 */
@Service
class PortfolioRoleService(
    private val roleRepository: PortfolioRoleRepository,
    private val portfolioRepository: PortfolioRepository,
    private val portfolioMemberRepository: com.credilink.repository.PortfolioMemberRepository,
    private val tenantRepository: com.credilink.repository.TenantRepository,
    private val taskAutomationRuleRepository: com.credilink.repository.TaskAutomationRuleRepository,
    private val portfolioScopeManager: com.credilink.iam.PortfolioScopeManager,
    private val entityManager: EntityManager,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        /**
         * Maps Roles tab UI action names → IAM action codes.
         * The UI uses display names from the schema; IAM uses short codes.
         */
        private val ACTION_NAME_TO_IAM_CODE = mapOf(
            // Common
            "View List" to "read", "View Profile" to "read", "View Detail" to "read", "View" to "read",
            "View Own" to "read", "View All" to "read",
            "Create" to "create", "Edit" to "update", "Delete" to "delete",
            "Export" to "export", "Export CSV" to "export", "Export PDF" to "export",
            "View Documents" to "read", "Upload Documents" to "create", "Delete Documents" to "delete",
            // Loan lifecycle
            "Submit for Approval" to "submit_for_approval",
            "Approve" to "approve", "Reject" to "reject",
            "Activate" to "activate",
            "Mark Defaulted" to "mark_defaulted",
            "Write Off" to "write_off",
            "Close" to "close",
            // Repayments + Payments
            "View Schedule" to "read", "Record Payment" to "create", "Upload Proof" to "create",
            "Verify" to "approve", "Dispute" to "reject",
            // Tasks — Start/Claim/Complete/Cancel/Reassign all enforce as tasks:update at the controller.
            "Mark Complete" to "update",
            "Start" to "update", "Claim" to "update", "Complete" to "update",
            "Cancel" to "update", "Reassign" to "update",
            // Members
            "Invite" to "invite", "Remove" to "delete", "Change Role" to "change_role",
        )

        val RESOURCE_SCHEMA: List<ResourceMetadata> = listOf(
            ResourceMetadata(
                key = "lenders",
                label = "Lenders",
                actions = listOf(
                    ActionMetadata("View List", "View List", "See the lender list page"),
                    ActionMetadata("View Profile", "View Profile", "Open a lender's detail page"),
                    ActionMetadata("Create", "Create", "Add new lenders"),
                    ActionMetadata("Edit", "Edit", "Update lender information"),
                    ActionMetadata("Export", "Export", "Export lender data to CSV/PDF"),
                    ActionMetadata("View Documents", "View Documents", "See uploaded KYC and other documents"),
                    ActionMetadata("Upload Documents", "Upload Documents", "Upload documents to a lender's profile"),
                    ActionMetadata("Delete Documents", "Delete Documents", "Remove documents from a lender's profile"),
                ),
                // Tiers chosen so a privacy-default role (reference) can identify a lender by code
                // or company name without seeing any contact PII. Payment-execution data lives on
                // LenderPaymentInstruction + LenderPaymentMethod (separately gated by payments /
                // repayments permissions), so a low-lender-tier user can still run repayment tasks.
                fields = listOf(
                    FieldMetadata("companyName", "Company Name", "Registered company name (corporate)", "reference", isSensitive = false),
                    FieldMetadata("status", "Status", "Active / Suspended / Disabled", "reference", isSensitive = false),
                    FieldMetadata("firstName", "First Name", "Lender's first name (individual / contact)", "basic", isSensitive = false),
                    FieldMetadata("surname", "Surname", "Lender's last name (individual / contact)", "basic", isSensitive = false),
                    FieldMetadata("lenderType", "Type", "Individual or Corporate", "basic", isSensitive = false),
                    FieldMetadata("email", "Email", "Contact email address", "standard", isSensitive = true),
                    FieldMetadata("phone", "Phone", "Contact phone number", "standard", isSensitive = true),
                    FieldMetadata("idNumber", "ID / Registration No.", "National ID, passport, or company registration number", "full", isSensitive = true),
                    FieldMetadata("address", "Address", "Physical or registered address", "full", isSensitive = true),
                    FieldMetadata("createdAt", "Joined Date", "When the lender record was created", "full", isSensitive = false),
                    FieldMetadata("nokName", "Next of Kin — Name", "Emergency contact full name", "full", isSensitive = true),
                    FieldMetadata("nokPhone", "Next of Kin — Phone", "Emergency contact phone number", "full", isSensitive = true),
                    FieldMetadata("nokEmail", "Next of Kin — Email", "Emergency contact email", "full", isSensitive = true),
                    FieldMetadata("nokRelationship", "Next of Kin — Relationship", "Relationship to lender", "full", isSensitive = false),
                    FieldMetadata("nokAddress", "Next of Kin — Address", "Emergency contact address", "full", isSensitive = true),
                    // Payment-instruction fields — gated here for the lender detail page only.
                    // Repayment task execution bypasses these (see getPaymentInstructions doc).
                    FieldMetadata("paymentInstructionReference", "Payment Reference", "Cross-account guidance shown to whoever is making the repayment (e.g. \"Use loan code as reference\")", "basic", isSensitive = false),
                    FieldMetadata("paymentInstructionNotes", "Payment Notes", "Free-form notes about how to pay this lender — may include contact hints, cutoff times, etc.", "standard", isSensitive = false),
                    FieldMetadata("paymentMethods", "Account Details", "Bank accounts, mobile-money numbers, and other payment-method records on this lender", "full", isSensitive = true),
                )
            ),
            ResourceMetadata(
                key = "loans",
                label = "Loans",
                actions = listOf(
                    ActionMetadata("View List", "View List", "See the loan list page"),
                    ActionMetadata("View Detail", "View Detail", "Open a loan's detail page"),
                    ActionMetadata("Create", "Create", "Create new loans"),
                    ActionMetadata("Edit", "Edit", "Update loan details while in DRAFT"),
                    ActionMetadata("Submit for Approval", "Submit for Approval", "Submit a draft loan for manager approval"),
                    ActionMetadata("Approve", "Approve", "Approve a loan pending approval"),
                    ActionMetadata("Reject", "Reject", "Reject a loan back to draft with a reason"),
                    ActionMetadata("Activate", "Activate", "Activate a loan and generate repayment schedule"),
                    ActionMetadata("Mark Defaulted", "Mark Defaulted", "Mark an active loan as defaulted"),
                    ActionMetadata("Write Off", "Write Off", "Write off a defaulted loan as unrecoverable"),
                    ActionMetadata("Close", "Close", "Close a matured or active loan"),
                    ActionMetadata("Export", "Export", "Export loan data"),
                    ActionMetadata("View Documents", "View Documents", "See loan documents"),
                    ActionMetadata("Upload Documents", "Upload Documents", "Upload documents to loans"),
                    ActionMetadata("Delete Documents", "Delete Documents", "Remove documents from loans"),
                ),
                fields = listOf(
                    FieldMetadata("lenderName", "Lender Name", "Name of the lender", "basic"),
                    FieldMetadata("principalAmount", "Principal Amount", "Loan principal", "standard"),
                    FieldMetadata("interestRate", "Interest Rate", "Annual interest rate", "standard"),
                    FieldMetadata("maturityAmount", "Maturity Amount", "Total amount due at maturity", "full"),
                    FieldMetadata("monthlyRepayment", "Monthly Repayment", "Calculated monthly payment", "standard"),
                    FieldMetadata("disbursementDate", "Disbursement Date", "When the loan was disbursed", "basic"),
                    FieldMetadata("maturityDate", "Maturity Date", "When the loan term ends", "basic"),
                    FieldMetadata("notes", "Notes", "Internal notes on the loan", "full"),
                )
            ),
            ResourceMetadata(
                key = "repayments",
                label = "Repayments",
                actions = listOf(
                    ActionMetadata("View Schedule", "View Schedule", "See repayment schedule"),
                    ActionMetadata("Record Payment", "Record Payment", "Mark a repayment as paid"),
                    ActionMetadata("Upload Proof", "Upload Proof", "Attach proof of payment"),
                    ActionMetadata("View Documents", "View Documents", "See payment proof documents"),
                    ActionMetadata("Export", "Export", "Export repayment data"),
                ),
                fields = listOf(
                    FieldMetadata("expectedAmount", "Expected Amount", "Scheduled repayment amount", "basic"),
                    FieldMetadata("actualAmountPaid", "Actual Amount Paid", "What was actually paid", "standard"),
                    FieldMetadata("paymentDate", "Payment Date", "When payment was recorded", "basic"),
                    FieldMetadata("outstandingBalance", "Outstanding Balance", "Remaining balance", "standard"),
                )
            ),
            ResourceMetadata(
                key = "payments",
                label = "Payments",
                // Verify/Dispute were renamed to Approve/Reject for cross-entity consistency
                // (loans use Approve/Reject too). The action map still recognises Verify/Dispute
                // for backwards-compat with any unmigrated role JSON.
                actions = listOf(
                    ActionMetadata("View", "View", "See payment records"),
                    ActionMetadata("Record Payment", "Record Payment", "Record a repayment made by the borrower"),
                    ActionMetadata("Edit", "Edit", "Edit a payment record (amount, date, notes, method)"),
                    ActionMetadata("Delete", "Delete", "Delete a payment record"),
                    ActionMetadata("Approve", "Approve", "Approve that a recorded payment was received"),
                    ActionMetadata("Reject", "Reject", "Reject a payment record — returns task to open"),
                    ActionMetadata("Export", "Export", "Export payment data"),
                ),
                fields = emptyList()
            ),
            ResourceMetadata(
                key = "tasks",
                label = "Tasks",
                actions = listOf(
                    ActionMetadata("View Own", "View Own", "See tasks assigned to you"),
                    ActionMetadata("View All", "View All", "See all portfolio tasks"),
                    ActionMetadata("Create", "Create", "Create new tasks"),
                    ActionMetadata("Edit", "Edit", "Edit task title and description"),
                    ActionMetadata("Start", "Start", "Start working on a task"),
                    ActionMetadata("Claim", "Claim", "Claim an unassigned task"),
                    ActionMetadata("Complete", "Complete", "Mark a task as completed"),
                    ActionMetadata("Cancel", "Cancel", "Cancel a task"),
                    ActionMetadata("Reassign", "Reassign", "Reassign a task to another user"),
                    ActionMetadata("Delete", "Delete", "Delete a task"),
                ),
                fields = emptyList()
            ),
            ResourceMetadata(
                key = "reports",
                label = "Reports",
                actions = listOf(
                    ActionMetadata("View", "View", "View reports"),
                    // Single Export covers CSV / XLSX / PDF — the controller annotation can't
                    // gate by format from the request body, so per-format gating wasn't ever
                    // enforced. The action map below still recognises legacy "Export CSV" /
                    // "Export PDF" strings so any role JSON written before the consolidation
                    // continues to resolve correctly.
                    ActionMetadata("Export", "Export", "Download reports (CSV / XLSX / PDF)"),
                ),
                fields = emptyList()
            ),
            ResourceMetadata(
                key = "analytics",
                label = "Insights",
                actions = listOf(
                    ActionMetadata("View", "View", "Access insights dashboard"),
                ),
                fields = emptyList()
            ),
            ResourceMetadata(
                key = "auditlogs",
                label = "Audit Logs",
                actions = listOf(
                    ActionMetadata("View", "View", "View audit trail"),
                ),
                fields = emptyList()
            ),
            ResourceMetadata(
                key = "settings",
                label = "Portfolio Settings",
                actions = listOf(
                    ActionMetadata("View", "View", "View portfolio settings"),
                    ActionMetadata("Edit", "Edit", "Modify portfolio settings"),
                ),
                fields = emptyList()
            ),
            ResourceMetadata(
                key = "members",
                label = "Members",
                actions = listOf(
                    ActionMetadata("View", "View", "See portfolio members"),
                    ActionMetadata("Invite", "Invite", "Invite new members"),
                    ActionMetadata("Remove", "Remove", "Remove members"),
                    ActionMetadata("Change Role", "Change Role", "Reassign member roles"),
                ),
                fields = emptyList()
            ),
        )

        val FIELD_VISIBILITY_TIERS = listOf("hidden", "reference", "basic", "standard", "full")
    }

    @Transactional(readOnly = true)
    fun getRoles(portfolioId: UUID, tenantId: UUID): List<RoleResponse> {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        return roleRepository.findByPortfolioId(portfolioId).map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun getResourceSchema(): List<ResourceMetadata> = RESOURCE_SCHEMA

    @Transactional
    fun updateRolePermissions(portfolioId: UUID, roleId: UUID, tenantId: UUID, request: UpdateRolePermissionsRequest): RoleResponse {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        val role = roleRepository.findById(roleId).orElseThrow {
            ResourceNotFoundException("Role not found")
        }

        // 1. Save to JSONB (for the UI to read back)
        role.permissions = request.permissions
        val saved = roleRepository.save(role)

        // 2. Sync to IAM role permissions — uses the role's stable iam_role_name (set at
        // creation, never changes on rename) so renames don't break the IAM grant.
        syncToIam(tenantId, role.iamRoleName, request.permissions)

        return saved.toResponse()
    }

    /**
     * Syncs JSONB permissions to IAM's role_permissions table.
     * Rebuilds the IAM role's permission set from scratch based on the JSONB.
     */
    private fun syncToIam(tenantId: UUID, iamRoleName: String, permissions: Map<String, Any>) {
        if (iamRoleName.isBlank()) return

        // Find the IAM role
        @Suppress("UNCHECKED_CAST")
        val iamRoleId = (entityManager.createNativeQuery(
            "SELECT id FROM iam_roles WHERE tenant_id = :tid AND name = :name"
        ).setParameter("tid", tenantId).setParameter("name", iamRoleName).resultList as List<UUID>).firstOrNull() ?: run {
            log.warn("IAM role '{}' not found for tenant {} — skipping sync", iamRoleName, tenantId)
            return
        }

        // Clear existing permissions for this role
        entityManager.createNativeQuery(
            "DELETE FROM iam_role_permissions WHERE role_id = :rid"
        ).setParameter("rid", iamRoleId).executeUpdate()

        // Build new permission set from JSONB
        for ((resourceCode, resourcePerms) in permissions) {
            val rp = resourcePerms as? Map<*, *> ?: continue
            val enabled = rp["enabled"] as? Boolean ?: false
            if (!enabled) continue

            val actions = (rp["actions"] as? List<*>)?.filterIsInstance<String>() ?: continue

            // Resolve IAM resource ID
            @Suppress("UNCHECKED_CAST")
            val resourceId = (entityManager.createNativeQuery(
                "SELECT id FROM iam_resources WHERE tenant_id = :tid AND code = :code"
            ).setParameter("tid", tenantId).setParameter("code", resourceCode).resultList as List<UUID>).firstOrNull() ?: continue

            // Map UI action names to IAM action codes, deduplicate
            val iamActionCodes = actions.mapNotNull { ACTION_NAME_TO_IAM_CODE[it] }.distinct()

            for (actionCode in iamActionCodes) {
                @Suppress("UNCHECKED_CAST")
                val actionId = (entityManager.createNativeQuery(
                    "SELECT id FROM iam_actions WHERE code = :code"
                ).setParameter("code", actionCode).resultList as List<UUID>).firstOrNull() ?: continue

                // Find or create the permission
                @Suppress("UNCHECKED_CAST")
                var permId = (entityManager.createNativeQuery(
                    "SELECT id FROM iam_permissions WHERE tenant_id = :tid AND resource_id = :rid AND action_id = :aid"
                ).setParameter("tid", tenantId).setParameter("rid", resourceId).setParameter("aid", actionId)
                    .resultList as List<UUID>).firstOrNull()

                if (permId == null) {
                    permId = UUID.randomUUID()
                    entityManager.createNativeQuery(
                        "INSERT INTO iam_permissions (id, tenant_id, resource_id, action_id, effect, version, created_at, updated_at) " +
                        "VALUES (:id, :tid, :rid, :aid, 'ALLOW', 0, now(), now()) ON CONFLICT DO NOTHING"
                    ).setParameter("id", permId).setParameter("tid", tenantId)
                     .setParameter("rid", resourceId).setParameter("aid", actionId).executeUpdate()

                    // Re-fetch in case ON CONFLICT hit
                    @Suppress("UNCHECKED_CAST")
                    permId = (entityManager.createNativeQuery(
                        "SELECT id FROM iam_permissions WHERE tenant_id = :tid AND resource_id = :rid AND action_id = :aid"
                    ).setParameter("tid", tenantId).setParameter("rid", resourceId).setParameter("aid", actionId)
                        .resultList as List<UUID>).firstOrNull() ?: continue
                }

                // Assign permission to role
                entityManager.createNativeQuery(
                    "INSERT INTO iam_role_permissions (role_id, permission_id, assigned_at) " +
                    "VALUES (:rid, :pid, now()) ON CONFLICT DO NOTHING"
                ).setParameter("rid", iamRoleId).setParameter("pid", permId).executeUpdate()
            }
        }

        log.info("Synced JSONB permissions to IAM for role '{}' (tenant={})", iamRoleName, tenantId)
    }

    // ── Custom-role CRUD ──

    @Transactional(readOnly = true)
    fun getStarterTemplates(): List<TemplateResponse> = StarterRoleTemplates.ALL.map {
        TemplateResponse(it.key, it.name, it.description, it.permissions)
    }

    @Transactional
    fun createRole(portfolioId: UUID, tenantId: UUID, request: CreateRoleRequest): RoleResponse {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        val name = request.name.trim()
        require(name.isNotBlank()) { "Role name is required" }
        require(name.length <= 50) { "Role name must be at most 50 characters" }
        if (roleRepository.findByPortfolioIdAndName(portfolioId, name) != null) {
            throw IllegalArgumentException("A role named '$name' already exists in this portfolio")
        }

        // Resolve permissions: template wins over explicit when both provided.
        val permissions: Map<String, Any> = request.templateKey
            ?.let { StarterRoleTemplates.findByKey(it)?.permissions
                ?: throw IllegalArgumentException("Unknown template: $it") }
            ?: request.permissions
            ?: emptyMap()

        val iamRoleName = PortfolioScopeManager.generateIamRoleName()
        val role = PortfolioRole().apply {
            this.portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            this.name = name
            this.description = request.description?.takeIf { it.isNotBlank() }?.trim()
            this.isSystem = false
            this.iamRoleName = iamRoleName
            this.permissions = permissions
        }
        val saved = roleRepository.save(role)

        // Create the IAM companion role + sync permissions. Best-effort: a failed IAM sync is
        // logged; the role record itself is committed so the Owner can retry by editing.
        try {
            portfolioScopeManager.createIamRoleForPortfolioRole(tenantId, iamRoleName)
            syncToIam(tenantId, iamRoleName, permissions)
        } catch (e: Exception) {
            log.warn("Failed to sync new role '{}' to IAM: {}", name, e.message)
        }

        return saved.toResponse()
    }

    @Transactional
    fun renameRole(portfolioId: UUID, roleId: UUID, tenantId: UUID, request: RenameRoleRequest): RoleResponse {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        val role = roleRepository.findById(roleId).orElseThrow {
            ResourceNotFoundException("Role not found")
        }

        var renamedFrom: String? = null
        request.name?.trim()?.let { newName ->
            require(newName.isNotBlank()) { "Role name cannot be empty" }
            require(newName.length <= 50) { "Role name must be at most 50 characters" }
            if (newName != role.name) {
                val collision = roleRepository.findByPortfolioIdAndName(portfolioId, newName)
                if (collision != null && collision.id != roleId) {
                    throw IllegalArgumentException("A role named '$newName' already exists")
                }
                renamedFrom = role.name
                role.name = newName
            }
        }
        request.description?.let {
            role.description = it.takeIf { s -> s.isNotBlank() }?.trim()
        }

        val saved = roleRepository.save(role)

        // Cascade the rename into stringly-typed references — eligibleApproverRoles on the
        // portfolio and audience_roles on every reminder rule. Without this, persisted configs
        // hold the old name forever and silently resolve to no users at fire time.
        renamedFrom?.let { oldName ->
            val newName = role.name ?: return@let
            cascadeRoleRename(portfolioId, oldName, newName)
        }

        // No IAM sync needed: iamRoleName is the stable identifier and didn't change.
        return saved.toResponse()
    }

    @Transactional
    fun deleteRole(portfolioId: UUID, roleId: UUID, tenantId: UUID) {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        val role = roleRepository.findById(roleId).orElseThrow {
            ResourceNotFoundException("Role not found")
        }
        if (role.isSystem) {
            throw IllegalStateException("System roles cannot be deleted")
        }

        // Separate real assignees from tenant-Owner stub rows. Pre-refactor flows auto-assigned
        // the Owner to "Admin"; those memberships are noise — the Owner has god-mode via the
        // tenant-bypass and never needs a portfolio_role row. Counting them as blockers means
        // the Owner can never delete the legacy Admin role on portfolios they themselves own,
        // so we filter them out and clean up the rows in the same transaction.
        val tenant = tenantRepository.findById(tenantId).orElse(null)
        val ownerUserId = tenant?.ownerUserId
        val assignees = portfolioMemberRepository.findByPortfolioRoleId(roleId)
        val (ownerStubs, realAssignees) = assignees.partition { it.userId == ownerUserId }

        if (realAssignees.isNotEmpty()) {
            throw IllegalStateException(
                "Role is assigned to ${realAssignees.size} member(s); reassign them before deleting"
            )
        }

        // Clean up Owner stub memberships before the role delete so the FK doesn't violate.
        if (ownerStubs.isNotEmpty()) {
            portfolioMemberRepository.deleteAll(ownerStubs)
            log.info("Cleaned up {} legacy Owner-stub portfolio_member row(s) for role '{}'", ownerStubs.size, role.name)
        }

        val iamRoleName = role.iamRoleName
        val deletedName = role.name
        val deletedRoleId = role.id ?: roleId
        roleRepository.delete(role)

        // Cascade the deletion into stringly-typed references so we don't leave dangling names
        // in the portfolio's approval config or any reminder rule's audience list, and into
        // the polymorphic subscription_recipients table where role IDs are stored without an FK.
        // Tokens (@portfolio_owner etc.) start with '@' and aren't real role names so they pass
        // through cleanly.
        deletedName?.let { cascadeRoleDeletion(portfolioId, it, deletedRoleId) }

        try {
            portfolioScopeManager.deleteIamRole(tenantId, iamRoleName)
        } catch (e: Exception) {
            log.warn("Failed to delete IAM companion role '{}': {}", iamRoleName, e.message)
        }
    }

    /**
     * Removes every reference to a deleted role from string-keyed config and from polymorphic
     * recipient tables. Specifically:
     * - portfolios.eligibleApproverRoles (by name)
     * - task_automation_rules.assignee_role (by name) — auto-tasks would land unassigned otherwise
     * - notification_subscription_recipients (by role id) — ROLE-typed rows would silently
     *   resolve to zero users since subscriber_id is a polymorphic UUID with no FK
     */
    private fun cascadeRoleDeletion(portfolioId: UUID, deletedName: String, deletedRoleId: UUID) {
        val portfolio = portfolioRepository.findById(portfolioId).orElse(null) ?: return
        if (portfolio.eligibleApproverRoles.any { it == deletedName }) {
            portfolio.eligibleApproverRoles = portfolio.eligibleApproverRoles.filter { it != deletedName }
            portfolioRepository.save(portfolio)
        }

        // Task automation rules: assignee_role is a single string. Null it out so the next
        // scheduler tick doesn't try to look up a missing role; the Owner can pick a new role
        // when they re-edit the rule.
        val taskRules = taskAutomationRuleRepository.findByPortfolioIdOrderByCreatedAtAsc(portfolioId)
        for (rule in taskRules) {
            if (rule.assigneeRole == deletedName) {
                rule.assigneeRole = null
                taskAutomationRuleRepository.save(rule)
            }
        }

        // Subscription recipients: polymorphic, no FK. Native SQL because the repo doesn't
        // expose a delete-by-(type, id) method and adding one for a single caller is overkill.
        val deleted = entityManager.createNativeQuery(
            "DELETE FROM notification_subscription_recipients " +
            "WHERE subscriber_type = 'ROLE' AND subscriber_id = :rid"
        ).setParameter("rid", deletedRoleId).executeUpdate()
        if (deleted > 0) {
            log.info("Removed {} subscription recipient row(s) for deleted role {}", deleted, deletedRoleId)
        }
    }

    /**
     * Replaces a renamed role's old name with its new name in string-keyed config. Idempotent —
     * only writes when the old name is present. Subscription recipients reference roles by ID,
     * not name, so renames don't need to touch that table.
     */
    private fun cascadeRoleRename(portfolioId: UUID, oldName: String, newName: String) {
        if (oldName == newName) return

        val portfolio = portfolioRepository.findById(portfolioId).orElse(null) ?: return
        if (portfolio.eligibleApproverRoles.any { it == oldName }) {
            portfolio.eligibleApproverRoles = portfolio.eligibleApproverRoles.map { if (it == oldName) newName else it }
            portfolioRepository.save(portfolio)
        }

        val taskRules = taskAutomationRuleRepository.findByPortfolioIdOrderByCreatedAtAsc(portfolioId)
        for (rule in taskRules) {
            if (rule.assigneeRole == oldName) {
                rule.assigneeRole = newName
                taskAutomationRuleRepository.save(rule)
            }
        }
    }

    private fun PortfolioRole.toResponse() = RoleResponse(
        id = id.toString(),
        name = name ?: "",
        description = description,
        isSystem = isSystem,
        permissions = permissions
    )
}
