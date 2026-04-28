package com.credilink.service

/**
 * Starter role templates the Owner can clone when creating a custom portfolio role.
 *
 * These are *templates*, not seeded roles. Picking one in the "+ Add role" modal copies its
 * permissions into a brand-new custom role. The Owner can then rename, edit, or delete that
 * role — the template itself isn't a system role and never lives in the database.
 *
 * Two templates were chosen to bake the **separation of duties** principle into onboarding:
 *
 *  - **Repayments Officer** can record payments but can't create or modify loans.
 *  - **Loan Officer** can originate loans but can't move money.
 *
 * That split protects against the "create a fake loan and pay yourself" failure mode without
 * requiring the Owner to think about controls explicitly. They can always relax it post-creation.
 */
data class RoleTemplate(
    val key: String,
    val name: String,
    val description: String,
    val permissions: Map<String, Any>,
)

object StarterRoleTemplates {

    val REPAYMENTS_OFFICER = RoleTemplate(
        key = "REPAYMENTS_OFFICER",
        name = "Repayments Officer",
        description = "Tracks and records repayments. Cannot create or modify loans.",
        permissions = mapOf(
            "loans" to mapOf(
                "enabled" to true,
                "actions" to listOf("View List", "View Detail")
            ),
            "lenders" to mapOf(
                "enabled" to true,
                "actions" to listOf("View List", "View Profile"),
                "fieldVisibility" to mapOf(
                    "lenderCode" to "visible", "companyName" to "visible", "status" to "visible",
                    "firstName" to "visible", "surname" to "visible", "lenderType" to "visible",
                    "email" to "visible", "phone" to "visible",
                    "idNumber" to "hidden", "address" to "hidden", "createdAt" to "hidden",
                    "nokName" to "hidden", "nokPhone" to "hidden", "nokEmail" to "hidden",
                    "nokRelationship" to "hidden", "nokAddress" to "hidden",
                    "paymentInstructionReference" to "visible",
                    "paymentInstructionNotes" to "visible",
                    "paymentMethods" to "hidden",
                ),
            ),
            "repayments" to mapOf(
                "enabled" to true,
                "actions" to listOf("View Schedule", "Upload Proof", "Export")
            ),
            "payments" to mapOf(
                "enabled" to true,
                "actions" to listOf("View", "Record Payment", "Edit", "Approve", "Reject")
            ),
            "tasks" to mapOf(
                "enabled" to true,
                "actions" to listOf("View Own", "View All", "Create", "Mark Complete", "Start", "Claim")
            ),
            "reports" to mapOf(
                "enabled" to true,
                "actions" to listOf("View", "Export CSV")
            ),
        )
    )

    val LOAN_OFFICER = RoleTemplate(
        key = "LOAN_OFFICER",
        name = "Loan Officer",
        description = "Onboards loans and lenders. Submits for Owner approval. Cannot record payments.",
        permissions = mapOf(
            "loans" to mapOf(
                "enabled" to true,
                "actions" to listOf(
                    "View List", "View Detail", "Create", "Edit",
                    "Submit for Approval", "Activate", "Export",
                    "View Documents", "Upload Documents"
                )
            ),
            "lenders" to mapOf(
                "enabled" to true,
                "actions" to listOf("View List", "View Profile", "Create", "Edit", "View Documents", "Upload Documents"),
                "fieldVisibility" to mapOf(
                    "lenderCode" to "visible", "companyName" to "visible", "status" to "visible",
                    "firstName" to "visible", "surname" to "visible", "lenderType" to "visible",
                    "email" to "visible", "phone" to "visible",
                    "idNumber" to "visible", "address" to "visible", "createdAt" to "visible",
                    "nokName" to "visible", "nokPhone" to "visible", "nokEmail" to "visible",
                    "nokRelationship" to "visible", "nokAddress" to "visible",
                    "paymentInstructionReference" to "visible",
                    "paymentInstructionNotes" to "visible",
                    "paymentMethods" to "visible",
                ),
            ),
            "repayments" to mapOf(
                "enabled" to true,
                "actions" to listOf("View Schedule")
            ),
            "payments" to mapOf(
                "enabled" to true,
                "actions" to listOf("View")
            ),
            "tasks" to mapOf(
                "enabled" to true,
                "actions" to listOf("View Own", "View All", "Create")
            ),
            "reports" to mapOf(
                "enabled" to true,
                "actions" to listOf("View")
            ),
        )
    )

    val ALL: List<RoleTemplate> = listOf(REPAYMENTS_OFFICER, LOAN_OFFICER)

    fun findByKey(key: String): RoleTemplate? = ALL.firstOrNull { it.key == key }
}
