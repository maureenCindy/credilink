package com.credilink.dto.response

data class TaskResponse(
    val id: String,
    val title: String,
    val description: String?,
    val assignedTo: String,
    val assignedToName: String?,
    val loanId: String?,
    val loanCode: String?,
    val paymentId: String? = null,
    val lenderId: String? = null,
    val lenderName: String? = null,
    val dueDate: String?,
    val priority: String,
    val status: String,
    val completedAt: String?,
    val createdAt: String,
    val assignedRoles: List<String> = emptyList(),
    val parentTaskId: String? = null,
    val category: String? = null,
    val subTaskCount: Long = 0,
    val completedSubTaskCount: Long = 0,
    val commentCount: Long = 0,
    val attachmentCount: Long = 0,
    val paymentInstructions: PaymentInstructionsResponse? = null,
    val completedBy: String? = null,
    val completedByName: String? = null,
    val automationRuleId: String? = null,
    val automationRuleName: String? = null,
    val reminderTotalCount: Long = 0,
    val reminderSentCount: Long = 0,
    val nextReminderAt: String? = null,
    val closureReason: String? = null,
)

data class TaskStatusHistoryResponse(
    val id: String,
    val taskId: String,
    val fromStatus: String?,
    val toStatus: String,
    val changedBy: String?,
    val changedByName: String?,
    val changedAt: String
)

data class TaskSummaryResponse(
    val totalPending: Long = 0,
    val totalOpen: Long,
    val totalInProgress: Long,
    val totalCompleted: Long,
    val totalOverdue: Long,
    /** Total leaf-task count regardless of status — drives the "All" pill so it matches the unfiltered list. */
    val totalAll: Long = 0,
    /** Active leaf tasks with no individual assignee — the claimable work pool. */
    val totalUnassigned: Long = 0,
    val myOpen: Long,
    val myInProgress: Long,
    val myOverdue: Long = 0,
    /** Tasks the caller has personally completed since the start of the current calendar month. */
    val myCompletedThisMonth: Long = 0,
)
