package com.credilink.service

import com.credilink.entity.Portfolio
import com.credilink.entity.PortfolioRole
import com.credilink.enums.SystemPortfolioRole
import com.credilink.repository.PortfolioRoleRepository
import org.springframework.stereotype.Component

/**
 * Seeds system portfolio roles when a new portfolio is created.
 * Called by PortfolioService after portfolio creation.
 */
@Component
class PortfolioRoleSeeder(
    private val portfolioRoleRepository: PortfolioRoleRepository
) {
    /**
     * Creates the 5 system roles for a portfolio. Returns the Admin role
     * (typically assigned to the portfolio creator).
     */
    fun seedSystemRoles(portfolio: Portfolio): PortfolioRole {
        var adminRole: PortfolioRole? = null

        for (role in SystemPortfolioRole.entries) {
            val existing = portfolioRoleRepository.findByPortfolioIdAndName(portfolio.id!!, role.displayName)
            if (existing != null) {
                if (role == SystemPortfolioRole.ADMIN) adminRole = existing
                continue
            }

            val portfolioRole = PortfolioRole().apply {
                this.portfolio = portfolio
                this.name = role.displayName
                this.description = role.description
                this.isSystem = true
                this.permissions = buildPermissions(role)
            }
            val saved = portfolioRoleRepository.save(portfolioRole)
            if (role == SystemPortfolioRole.ADMIN) adminRole = saved
        }

        return adminRole ?: portfolioRoleRepository.findByPortfolioIdAndName(portfolio.id!!, "Admin")
            ?: throw IllegalStateException("Admin role not found after seeding")
    }

    private fun buildPermissions(role: SystemPortfolioRole): Map<String, Any> = when (role) {
        SystemPortfolioRole.ADMIN -> mapOf(
            "lenders" to mapOf("enabled" to true, "actions" to listOf("View List", "View Profile", "Create", "Edit", "Export", "View Documents", "Upload Documents")),
            "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail", "Create", "Edit", "Change Status", "Export", "View Documents", "Upload Documents", "Delete Documents")),
            "repayments" to mapOf("enabled" to true, "actions" to listOf("View Schedule", "Record Payment", "Upload Proof", "View Documents", "Export")),
            "payments" to mapOf("enabled" to true, "actions" to listOf("View", "Approve", "Reject", "Export")),
            "tasks" to mapOf("enabled" to true, "actions" to listOf("View Own", "View All", "Create", "Mark Complete")),
            "reports" to mapOf("enabled" to true, "actions" to listOf("View", "Export CSV", "Export PDF")),
            "analytics" to mapOf("enabled" to true, "actions" to listOf("View")),
            "auditlogs" to mapOf("enabled" to true, "actions" to listOf("View")),
            "settings" to mapOf("enabled" to true),
            "members" to mapOf("enabled" to true)
        )
        SystemPortfolioRole.FINANCE -> mapOf(
            "lenders" to mapOf("enabled" to true, "actions" to listOf("View List", "View Profile")),
            "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail", "Edit", "Export")),
            "repayments" to mapOf("enabled" to true, "actions" to listOf("View Schedule", "Record Payment", "Export")),
            "payments" to mapOf("enabled" to true, "actions" to listOf("View", "Approve", "Reject", "Export")),
            "reports" to mapOf("enabled" to true, "actions" to listOf("View", "Export CSV", "Export PDF"))
        )
        SystemPortfolioRole.LOAN_OFFICER -> mapOf(
            "lenders" to mapOf("enabled" to true, "actions" to listOf("View List", "View Profile", "Create", "Edit", "View Documents", "Upload Documents")),
            "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail", "Create", "Edit", "Change Status", "View Documents", "Upload Documents")),
            "repayments" to mapOf("enabled" to true, "actions" to listOf("View Schedule", "Record Payment", "Upload Proof")),
            "tasks" to mapOf("enabled" to true, "actions" to listOf("View Own", "View All", "Create", "Mark Complete"))
        )
        SystemPortfolioRole.AUDITOR -> mapOf(
            "lenders" to mapOf("enabled" to true, "actions" to listOf("View List", "View Profile", "View Documents")),
            "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail", "View Documents")),
            "repayments" to mapOf("enabled" to true, "actions" to listOf("View Schedule", "View Documents")),
            "payments" to mapOf("enabled" to true, "actions" to listOf("View")),
            "reports" to mapOf("enabled" to true, "actions" to listOf("View", "Export CSV", "Export PDF")),
            "analytics" to mapOf("enabled" to true, "actions" to listOf("View")),
            "auditlogs" to mapOf("enabled" to true, "actions" to listOf("View"))
        )
        SystemPortfolioRole.VIEWER -> mapOf(
            "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail")),
            "lenders" to mapOf("enabled" to true, "actions" to listOf("View List"))
        )
    }
}
