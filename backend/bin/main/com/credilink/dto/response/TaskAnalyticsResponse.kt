package com.credilink.dto.response

data class TaskAnalyticsResponse(
    val periodLabel: String,
    val periodStart: String,
    val periodEnd: String,
    /** % of completed tasks (within the window) closed on/before their due date. Null when totalCompleted == 0. */
    val onTimeCompletionRate: Double?,
    val onTimeCompletedCount: Long,
    val totalCompletedInPeriod: Long,
    /** Currently overdue (open status, dueDate < today) — point-in-time. */
    val currentlyOverdue: OverdueBreakdownResponse,
    /** Overdue count one window-length ago — drives the trend delta on the Currently Overdue card. */
    val previousOverdueCount: Long,
    /** Created vs completed counts per sub-period. */
    val throughput: List<ThroughputPointResponse>,
    /** Top assignees by completed count within the window (max 10). UI hides this entirely when
     *  there's only one distinct assignee (typical for a solo/small-team borrower). */
    val assigneeLeaderboard: List<AssigneeStatResponse>,
    /** Median days between createdAt and completedAt for tasks closed in the window. Null if no completions. */
    val medianTurnaroundDays: Double?,
    /** Split of completions in the window: auto (system fired the close) vs manual (user clicked complete). */
    val completionMix: CompletionMixResponse,
    /** Open + completed counts grouped by category — surfaces what kind of work is dominating. */
    val tasksByCategory: TasksByCategoryResponse,
    /** Top open tasks ranked by days overdue (most overdue first). UI shows top 5 with drill-down. */
    val mostOverdueTasks: List<OverdueTaskResponse>,
)

data class TasksByCategoryResponse(
    val open: CategoryCounts,
    val completed: CategoryCounts,
)

data class CategoryCounts(
    val repayment: Long,
    val document: Long,
    val custom: Long,
)

data class OverdueTaskResponse(
    val id: String,
    val title: String,
    val loanCode: String?,
    val daysOverdue: Long,
    val priority: String,
    val category: String?,
    val assigneeName: String?,
)

data class CompletionMixResponse(
    val auto: Long,
    val manual: Long,
)

data class OverdueBreakdownResponse(
    val total: Long,
    val under7Days: Long,
    val days7to30: Long,
    val over30Days: Long,
)

data class ThroughputPointResponse(
    val periodLabel: String,
    val created: Long,
    val completed: Long,
)

data class AssigneeStatResponse(
    val userId: String,
    val name: String,
    val completedCount: Long,
)

