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
    private val entityManager: EntityManager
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
                fields = listOf(
                    FieldMetadata("firstName", "First Name", "Lender's first name (individual)", "basic", isSensitive = false),
                    FieldMetadata("surname", "Surname", "Lender's last name (individual)", "basic", isSensitive = false),
                    FieldMetadata("companyName", "Company Name", "Registered company name (corporate)", "basic", isSensitive = false),
                    FieldMetadata("email", "Email", "Contact email address", "basic", isSensitive = true),
                    FieldMetadata("phone", "Phone", "Contact phone number", "standard", isSensitive = true),
                    FieldMetadata("idNumber", "ID / Registration No.", "National ID, passport, or company registration number", "full", isSensitive = true),
                    FieldMetadata("bankAccount", "Bank Account", "Banking details", "full", isSensitive = true),
                    FieldMetadata("address", "Address", "Physical or registered address", "standard", isSensitive = true),
                    FieldMetadata("nokName", "Next of Kin — Name", "Emergency contact full name", "full", isSensitive = true),
                    FieldMetadata("nokPhone", "Next of Kin — Phone", "Emergency contact phone number", "full", isSensitive = true),
                    FieldMetadata("nokEmail", "Next of Kin — Email", "Emergency contact email", "full", isSensitive = true),
                    FieldMetadata("nokRelationship", "Next of Kin — Relationship", "Relationship to lender", "full", isSensitive = false),
                    FieldMetadata("nokAddress", "Next of Kin — Address", "Emergency contact address", "full", isSensitive = true),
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
                actions = listOf(
                    ActionMetadata("View", "View", "See payment records"),
                    ActionMetadata("Record Payment", "Record Payment", "Record a repayment made by the borrower"),
                    ActionMetadata("Edit", "Edit", "Edit a payment record (amount, date, notes, method)"),
                    ActionMetadata("Delete", "Delete", "Delete a payment record"),
                    ActionMetadata("Verify", "Verify", "Verify that a recorded payment was received"),
                    ActionMetadata("Dispute", "Dispute", "Dispute a payment record — returns task to open"),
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
                    ActionMetadata("Export CSV", "Export CSV", "Download reports as CSV"),
                    ActionMetadata("Export PDF", "Export PDF", "Download reports as PDF"),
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

        // 2. Sync to IAM role permissions
        syncToIam(tenantId, role.name ?: "", request.permissions)

        return saved.toResponse()
    }

    /**
     * Syncs JSONB permissions to IAM's role_permissions table.
     * Rebuilds the IAM role's permission set from scratch based on the JSONB.
     */
    private fun syncToIam(tenantId: UUID, portfolioRoleName: String, permissions: Map<String, Any>) {
        val iamRoleName = PortfolioScopeManager.ROLE_MAP[portfolioRoleName] ?: return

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

    private fun PortfolioRole.toResponse() = RoleResponse(
        id = id.toString(),
        name = name ?: "",
        description = description,
        isSystem = isSystem,
        permissions = permissions
    )
}
