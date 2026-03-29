package com.credilink.service

import com.credilink.entity.PortfolioRole
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.PortfolioRoleRepository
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
    val defaultTier: String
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
    private val portfolioRepository: PortfolioRepository
) {

    companion object {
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
                ),
                fields = listOf(
                    FieldMetadata("firstName", "First Name", "Lender's first name", "basic"),
                    FieldMetadata("surname", "Surname", "Lender's last name", "basic"),
                    FieldMetadata("email", "Email", "Lender's email address", "basic"),
                    FieldMetadata("phone", "Phone", "Phone number", "standard"),
                    FieldMetadata("idNumber", "ID Number", "National ID or passport", "full"),
                    FieldMetadata("bankAccount", "Bank Account", "Banking details", "full"),
                    FieldMetadata("address", "Address", "Physical address", "standard"),
                )
            ),
            ResourceMetadata(
                key = "loans",
                label = "Loans",
                actions = listOf(
                    ActionMetadata("View List", "View List", "See the loan list page"),
                    ActionMetadata("View Detail", "View Detail", "Open a loan's detail page"),
                    ActionMetadata("Create", "Create", "Create new loans"),
                    ActionMetadata("Edit", "Edit", "Update loan details"),
                    ActionMetadata("Change Status", "Change Status", "Move loans between lifecycle stages"),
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
                    ActionMetadata("Approve", "Approve", "Approve pending payments"),
                    ActionMetadata("Reject", "Reject", "Reject pending payments"),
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
                    ActionMetadata("Mark Complete", "Mark Complete", "Complete tasks"),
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
                label = "Analytics",
                actions = listOf(
                    ActionMetadata("View", "View", "Access analytics dashboard"),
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

        role.permissions = request.permissions
        return roleRepository.save(role).toResponse()
    }

    private fun PortfolioRole.toResponse() = RoleResponse(
        id = id.toString(),
        name = name ?: "",
        description = description,
        isSystem = isSystem,
        permissions = permissions
    )
}
