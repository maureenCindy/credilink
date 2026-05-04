package com.credilink.permission

/**
 * Single source of truth for all entity permissions, actions, fields, and tier definitions.
 * Self-validates at application startup via [PermissionRegistryValidator].
 */
object PermissionRegistry {

    val TIER_ORDER = listOf("none", "reference", "basic", "standard", "full")

    data class FieldDef(
        val key: String,
        val label: String,
        val minTier: String,
        val maskable: Boolean = true,
        val sourceEntity: String? = null
    )

    data class ActionDef(
        val key: String,
        val label: String,
        val requires: List<String> = emptyList()
    )

    data class EntityDef(
        val key: String,
        val label: String,
        val actions: List<ActionDef>,
        val fields: List<FieldDef>,
        val tiers: List<String> = TIER_ORDER
    )

    val ENTITIES: Map<String, EntityDef> = mapOf(

        // ─── Lenders ───────────────────────────────────────────────
        "lenders" to EntityDef(
            key = "lenders",
            label = "Lenders",
            actions = listOf(
                ActionDef("View List", "View lender list"),
                ActionDef("View Profile", "View lender profile"),
                ActionDef("Create", "Create lender", requires = listOf("View Profile")),
                ActionDef("Edit", "Edit lender", requires = listOf("View Profile")),
                ActionDef("Export", "Export lender data"),
                ActionDef("View Documents", "View lender documents", requires = listOf("View Profile")),
                ActionDef("Upload Documents", "Upload lender documents", requires = listOf("View Documents"))
            ),
            // Field tiers chosen so a privacy-default role (`reference` tier) can identify a lender
            // by code or company name without seeing any contact PII. Payment-execution data
            // (account, reference, notes) is intentionally NOT here — it lives on
            // LenderPaymentInstruction / LenderPaymentMethod and is gated by repayments / payments
            // permissions, so a low-lender-tier user can still execute repayment tasks.
            fields = listOf(
                FieldDef("lenderCode", "Lender Code", "reference"),
                FieldDef("companyName", "Company Name", "reference"),
                FieldDef("status", "Status", "reference"),
                FieldDef("firstName", "First Name", "basic"),
                FieldDef("surname", "Surname", "basic"),
                FieldDef("lenderType", "Type", "basic"),
                FieldDef("email", "Email", "standard"),
                FieldDef("phone", "Phone", "standard"),
                FieldDef("idNumber", "ID / Registration No.", "full"),
                FieldDef("address", "Address", "full"),
                FieldDef("createdAt", "Joined Date", "full"),
                FieldDef("nokName", "Next of Kin — Name", "full"),
                FieldDef("nokPhone", "Next of Kin — Phone", "full"),
                FieldDef("nokEmail", "Next of Kin — Email", "full"),
                FieldDef("nokRelationship", "Next of Kin — Relationship", "full"),
                FieldDef("nokAddress", "Next of Kin — Address", "full"),
                // Payment-instruction fields. These live in child entities (LenderPaymentInstruction
                // and LenderPaymentMethod) but are gated here as part of "what you see about this
                // lender" on the lender detail page. Repayment task DTOs bypass this — see
                // LenderPaymentMethodService.getPaymentInstructions for path-A rationale.
                FieldDef("paymentInstructionReference", "Payment Reference", "basic", maskable = false),
                FieldDef("paymentInstructionNotes", "Payment Notes", "standard", maskable = false),
                FieldDef("paymentMethods", "Account Details", "full", maskable = false),
            )
        ),

        // ─── Loans ───────────────────────────────────────────────────
        "loans" to EntityDef(
            key = "loans",
            label = "Loans",
            actions = listOf(
                ActionDef("View List", "View loan list"),
                ActionDef("View Detail", "View loan details"),
                ActionDef("Create", "Create loan", requires = listOf("View Detail")),
                ActionDef("Edit", "Edit loan", requires = listOf("View Detail")),
                ActionDef("Change Status", "Change loan status", requires = listOf("View Detail")),
                ActionDef("Export", "Export loan data"),
                ActionDef("View Documents", "View loan documents", requires = listOf("View Detail")),
                ActionDef("Upload Documents", "Upload loan documents", requires = listOf("View Documents")),
                ActionDef("Delete Documents", "Delete loan documents", requires = listOf("View Documents"))
            ),
            fields = listOf(
                FieldDef("loanCode", "Loan Code", "reference"),
                FieldDef("lenderInitials", "Lender Initials", "reference", maskable = false, sourceEntity = "lenders"),
                FieldDef("lenderName", "Lender Name", "basic", sourceEntity = "lenders"),
                FieldDef("lenderId", "Lender ID", "basic", maskable = false, sourceEntity = "lenders"),
                FieldDef("disbursementDate", "Disbursement Date", "basic"),
                FieldDef("maturityDate", "Maturity Date", "basic"),
                FieldDef("repaymentPeriods", "Repayment Periods", "basic", maskable = false),
                FieldDef("tenorMonths", "Tenor (Months)", "basic", maskable = false),
                FieldDef("tenorDays", "Tenor (Days)", "basic", maskable = false),
                FieldDef("principalAmount", "Principal Amount", "standard"),
                FieldDef("interestRate", "Interest Rate", "standard"),
                FieldDef("monthlyRepayment", "Monthly Repayment", "standard"),
                FieldDef("proceeds", "Net Proceeds", "full"),
                FieldDef("effectiveRate", "Effective Rate", "full"),
                FieldDef("totalInterest", "Total Interest", "full"),
                FieldDef("maturityAmount", "Maturity Amount", "full"),
                FieldDef("notes", "Notes", "full", maskable = false)
            )
        ),

        // ─── Repayments ──────────────────────────────────────────────
        // The "schedule view" of loan installments. Read-only operations + supporting docs.
        // Money-movement actions (Record Payment, Edit, Delete, Approve, Reject) live on `payments`.
        "repayments" to EntityDef(
            key = "repayments",
            label = "Repayments",
            actions = listOf(
                ActionDef("View Schedule", "View repayment schedule"),
                ActionDef("Upload Proof", "Upload proof of payment", requires = listOf("View Schedule")),
                ActionDef("View Documents", "View repayment documents", requires = listOf("View Schedule")),
                ActionDef("Export", "Export repayment data")
            ),
            fields = listOf(
                FieldDef("dueDate", "Due Date", "reference"),
                FieldDef("status", "Status", "reference"),
                FieldDef("expectedAmount", "Expected Amount", "basic"),
                FieldDef("actualAmountPaid", "Actual Paid", "standard"),
                FieldDef("paymentDate", "Payment Date", "standard"),
                FieldDef("variance", "Variance", "standard"),
                FieldDef("outstandingBalance", "Outstanding Balance", "full"),
                FieldDef("proofOfPaymentPath", "Proof of Payment", "full", maskable = false)
            )
        ),

        // ─── Payments ────────────────────────────────────────────────
        "payments" to EntityDef(
            key = "payments",
            label = "Payments",
            actions = listOf(
                ActionDef("View", "View payments"),
                // "Record Payment" lives here, not on repayments — recording inserts a payments row,
                // and the controller already enforces payments:create. Keeping the permission close
                // to the write avoids the "UI button visible, server returns 403" divergence that
                // existed when the permission lived on repayments.
                ActionDef("Record Payment", "Record a repayment made by the borrower", requires = listOf("View")),
                ActionDef("Edit", "Edit payment record (amount, date, notes, method)", requires = listOf("View")),
                ActionDef("Delete", "Delete a payment record", requires = listOf("View")),
                ActionDef("Approve", "Approve payment", requires = listOf("View")),
                ActionDef("Reject", "Reject payment", requires = listOf("View")),
                ActionDef("Export", "Export payment data")
            ),
            fields = listOf(
                FieldDef("paymentReference", "Payment Ref", "reference"),
                FieldDef("amount", "Amount", "basic"),
                FieldDef("paymentDate", "Date", "basic"),
                FieldDef("status", "Status", "standard"),
                FieldDef("paymentMethod", "Method", "standard"),
                FieldDef("currency", "Currency", "full"),
                FieldDef("exchangeRate", "Exchange Rate", "full"),
                FieldDef("proofOfPaymentPath", "Proof", "full", maskable = false)
            )
        ),

        // ─── Tasks ───────────────────────────────────────────────────
        "tasks" to EntityDef(
            key = "tasks",
            label = "Tasks",
            actions = listOf(
                ActionDef("View Own", "View own tasks"),
                ActionDef("View All", "View all tasks"),
                ActionDef("Create", "Create task", requires = listOf("View Own")),
                ActionDef("Edit", "Edit task", requires = listOf("View Own")),
                ActionDef("Start", "Start task", requires = listOf("View Own")),
                ActionDef("Claim", "Claim task", requires = listOf("View Own")),
                ActionDef("Complete", "Complete task", requires = listOf("View Own")),
                ActionDef("Cancel", "Cancel task", requires = listOf("View Own")),
                ActionDef("Reassign", "Reassign task", requires = listOf("View Own")),
                ActionDef("Delete", "Delete task", requires = listOf("View Own")),
                ActionDef("Mark Complete", "Mark task complete", requires = listOf("View Own"))
            ),
            tiers = listOf("none", "basic", "full"),
            fields = listOf(
                FieldDef("title", "Title", "basic"),
                FieldDef("dueDate", "Due Date", "basic"),
                FieldDef("status", "Status", "basic"),
                FieldDef("description", "Description", "full"),
                FieldDef("priority", "Priority", "full")
            )
        ),

        // ─── Reports ─────────────────────────────────────────────────
        // Single Export action (no CSV/PDF split): the controller can't pick the format until
        // the request body is parsed, so a per-format @RequiresPermission would either need a
        // body-parsing interceptor or never fire correctly. Until per-format gating is a real
        // product requirement, one Export gate matches the controller's behaviour.
        "reports" to EntityDef(
            key = "reports",
            label = "Reports",
            actions = listOf(
                ActionDef("View", "View reports"),
                ActionDef("Export", "Export reports (CSV / XLSX / PDF)")
            ),
            tiers = listOf("none", "full"),
            fields = listOf(
                FieldDef("data", "All report data", "full", maskable = false)
            )
        ),

        // ─── Analytics ──────────────────────────────────────────────
        "analytics" to EntityDef(
            key = "analytics",
            label = "Insights",
            actions = listOf(
                ActionDef("View", "View portfolio insights")
            ),
            tiers = listOf("none", "full"),
            fields = listOf(
                FieldDef("data", "All analytics data", "full", maskable = false)
            )
        ),

        // ─── Audit Logs ─────────────────────────────────────────────
        "auditlogs" to EntityDef(
            key = "auditlogs",
            label = "Audit Logs",
            actions = listOf(
                ActionDef("View", "View audit logs")
            ),
            tiers = listOf("none", "full"),
            fields = listOf(
                FieldDef("data", "All audit entries", "full", maskable = false)
            )
        )
    )

    fun tierRank(tier: String): Int = TIER_ORDER.indexOf(tier).takeIf { it >= 0 } ?: 0

    fun getEntityDef(entity: String): EntityDef? = ENTITIES[entity]

    fun getFieldsForTier(entity: String, tier: String): List<FieldDef> {
        val def = ENTITIES[entity] ?: return emptyList()
        val tierIndex = TIER_ORDER.indexOf(tier)
        if (tierIndex < 0) return emptyList()
        return def.fields.filter { TIER_ORDER.indexOf(it.minTier) <= tierIndex }
    }

    fun validateActionDeps(entity: String, actions: List<String>): List<String> {
        val def = ENTITIES[entity] ?: return emptyList()
        val violations = mutableListOf<String>()
        for (action in def.actions) {
            if (action.key in actions) {
                for (req in action.requires) {
                    if (req !in actions) {
                        violations.add("'${action.key}' requires '$req'")
                    }
                }
            }
        }
        return violations
    }

    fun validateRegistryIntegrity() {
        for ((entityKey, def) in ENTITIES) {
            val validKeys = def.actions.map { it.key }.toSet()
            for (action in def.actions) {
                for (req in action.requires) {
                    check(req in validKeys) {
                        "Registry integrity error: action '${action.key}' in '$entityKey' " +
                            "requires '$req' which does not exist in this entity's action list"
                    }
                }
            }
            for (field in def.fields) {
                check(field.minTier in TIER_ORDER) {
                    "Registry integrity error: field '${field.key}' in '$entityKey' " +
                        "references tier '${field.minTier}' which is not in TIER_ORDER"
                }
                field.sourceEntity?.let { src ->
                    check(src in ENTITIES) {
                        "Registry integrity error: field '${field.key}' in '$entityKey' " +
                            "references sourceEntity '$src' which does not exist"
                    }
                }
            }
            // Validate entity tiers are a subset of TIER_ORDER
            for (tier in def.tiers) {
                check(tier in TIER_ORDER) {
                    "Registry integrity error: entity '$entityKey' " +
                        "references tier '$tier' which is not in TIER_ORDER"
                }
            }
        }
    }
}
