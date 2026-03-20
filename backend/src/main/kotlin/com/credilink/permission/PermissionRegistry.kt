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

        // ─── Investors ───────────────────────────────────────────────
        "investors" to EntityDef(
            key = "investors",
            label = "Investors",
            actions = listOf(
                ActionDef("View List", "View investor list"),
                ActionDef("View Profile", "View investor profile"),
                ActionDef("Create", "Create investor", requires = listOf("View Profile")),
                ActionDef("Edit", "Edit investor", requires = listOf("View Profile")),
                ActionDef("Export", "Export investor data"),
                ActionDef("View Documents", "View investor documents", requires = listOf("View Profile")),
                ActionDef("Upload Documents", "Upload investor documents", requires = listOf("View Documents"))
            ),
            fields = listOf(
                FieldDef("investorCode", "Investor Code", "reference"),
                FieldDef("surname", "Surname", "basic"),
                FieldDef("firstName", "First Name", "basic"),
                FieldDef("email", "Email", "basic"),
                FieldDef("phone", "Phone", "standard"),
                FieldDef("physicalAddress", "Address", "standard"),
                FieldDef("preferredCurrencies", "Currency", "standard", maskable = false),
                FieldDef("preferredChannels", "Channels", "standard", maskable = false),
                FieldDef("nationalId", "National ID", "full"),
                FieldDef("bankName", "Bank Name", "full"),
                FieldDef("bankAccountNumber", "Bank Account", "full"),
                FieldDef("bankBranchCode", "Bank Branch Code", "full"),
                FieldDef("taxId", "Tax ID", "full")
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
                FieldDef("investorInitials", "Investor Initials", "reference", maskable = false, sourceEntity = "investors"),
                FieldDef("investorName", "Investor Name", "basic", sourceEntity = "investors"),
                FieldDef("investorId", "Investor ID", "basic", maskable = false, sourceEntity = "investors"),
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
        "repayments" to EntityDef(
            key = "repayments",
            label = "Repayments",
            actions = listOf(
                ActionDef("View Schedule", "View repayment schedule"),
                ActionDef("Record Payment", "Record a payment", requires = listOf("View Schedule")),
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
                ActionDef("Mark Complete", "Mark task complete", requires = listOf("View Own"))
            ),
            tiers = listOf("none", "basic", "full"),
            fields = listOf(
                FieldDef("title", "Title", "basic"),
                FieldDef("dueDate", "Due Date", "basic"),
                FieldDef("status", "Status", "basic"),
                FieldDef("description", "Description", "full"),
                FieldDef("priority", "Priority", "full"),
                FieldDef("assignedByName", "Assigned By", "full")
            )
        ),

        // ─── Reports ─────────────────────────────────────────────────
        "reports" to EntityDef(
            key = "reports",
            label = "Reports",
            actions = listOf(
                ActionDef("View", "View reports"),
                ActionDef("Export CSV", "Export as CSV"),
                ActionDef("Export PDF", "Export as PDF")
            ),
            tiers = listOf("none", "full"),
            fields = listOf(
                FieldDef("data", "All report data", "full", maskable = false)
            )
        ),

        // ─── Analytics ──────────────────────────────────────────────
        "analytics" to EntityDef(
            key = "analytics",
            label = "Analytics",
            actions = listOf(
                ActionDef("View", "View portfolio analytics")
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
