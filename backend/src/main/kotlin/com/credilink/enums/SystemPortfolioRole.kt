package com.credilink.enums

/**
 * System portfolio roles seeded on every portfolio creation.
 * Custom roles can be added per portfolio but these cannot be deleted.
 */
enum class SystemPortfolioRole(val displayName: String, val description: String) {
    ADMIN("Admin", "Full control: settings, members, all data, delete portfolio"),
    FINANCE("Finance", "View/edit loans, record payments, view reports, export data"),
    LOAN_OFFICER("Loan Officer", "Create/edit loans, manage lenders, record payments, manage tasks"),
    AUDITOR("Auditor", "Read-only: all data, reports, audit trail"),
    VIEWER("Viewer", "Read-only: dashboard, loan list")
}
