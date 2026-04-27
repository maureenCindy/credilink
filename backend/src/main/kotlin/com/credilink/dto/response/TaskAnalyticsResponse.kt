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
    /** Created vs completed counts per sub-period. */
    val throughput: List<ThroughputPointResponse>,
    /** Top assignees by completed count within the window (max 10). */
    val assigneeLeaderboard: List<AssigneeStatResponse>,
    /** Open tasks waiting on each role pool (max 10). */
    val openByRole: List<RoleStatResponse>,
    /** Median days between createdAt and completedAt for tasks closed in the window. Null if no completions. */
    val medianTurnaroundDays: Double?,
    /** Split of completions in the window: auto (system fired the close) vs manual (user clicked complete). */
    val completionMix: CompletionMixResponse,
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

data class RoleStatResponse(
    val role: String,
    val openCount: Long,
)
