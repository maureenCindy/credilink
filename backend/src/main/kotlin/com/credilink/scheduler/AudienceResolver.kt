package com.credilink.scheduler

import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.TenantRepository
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Resolves a reminder rule's audience (mixed list of role names + special tokens) into the
 * concrete set of user IDs that should receive the notification.
 *
 * Tokens are first-class because the system Owner has god-mode and is in NO portfolio role,
 * so a roles-only audience would silently drop them. Same for the loan creator who may not
 * be in the role used to bucket "approvers" or "viewers". Tokens fix this with explicit intent.
 *
 * Supported tokens:
 *   @portfolio_owner — tenant Owner (always exists, always silent without this token)
 *   @loan_creator    — user who created the loan (loan.createdBy)
 *   @loan_assignee   — user assigned to the loan (loan.assignedTo, optional)
 *   @task_assignee   — user assigned to the task (task.assignedTo, optional)
 *
 * Anything not starting with '@' is treated as a portfolio role name and resolved against
 * portfolio_members (active members only — Pending/Suspended skipped).
 */
@Component
class AudienceResolver(
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val tenantRepository: TenantRepository,
) {

    companion object {
        const val TOKEN_PORTFOLIO_OWNER = "@portfolio_owner"
        const val TOKEN_LOAN_CREATOR = "@loan_creator"
        const val TOKEN_LOAN_ASSIGNEE = "@loan_assignee"
        const val TOKEN_TASK_ASSIGNEE = "@task_assignee"

        private val INACTIVE_MEMBER_STATUSES = setOf("pending", "suspended")
    }

    data class Context(
        val loanCreatedBy: UUID? = null,
        val loanAssignedTo: UUID? = null,
        val taskAssignedTo: UUID? = null,
    )

    fun resolve(audience: List<String>, tenantId: UUID, portfolioId: UUID, context: Context): Set<UUID> {
        if (audience.isEmpty()) return emptySet()

        val (tokens, roleNames) = audience.partition { it.startsWith("@") }
        val userIds = mutableSetOf<UUID>()

        // Token expansion — each may resolve to 0 or 1 user.
        for (token in tokens) {
            when (token) {
                TOKEN_PORTFOLIO_OWNER -> {
                    tenantRepository.findById(tenantId).orElse(null)?.ownerUserId?.let { userIds.add(it) }
                }
                TOKEN_LOAN_CREATOR -> context.loanCreatedBy?.let { userIds.add(it) }
                TOKEN_LOAN_ASSIGNEE -> context.loanAssignedTo?.let { userIds.add(it) }
                TOKEN_TASK_ASSIGNEE -> context.taskAssignedTo?.let { userIds.add(it) }
                // Unknown tokens are silently ignored — keeps forward compatibility when adding
                // new tokens; a stale rule referencing a removed token won't error out, just
                // contributes nothing.
            }
        }

        // Role-name expansion — fan out to all active members in the named roles.
        if (roleNames.isNotEmpty()) {
            val members = portfolioMemberRepository.findByPortfolioIdWithRole(portfolioId)
            for (member in members) {
                if (member.status.lowercase() in INACTIVE_MEMBER_STATUSES) continue
                if (member.portfolioRole?.name in roleNames) {
                    member.userId?.let { userIds.add(it) }
                }
            }
        }

        return userIds
    }
}
