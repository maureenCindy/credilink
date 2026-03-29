package com.credilink.dto.response

data class TaskResponse(
    val id: String,
    val title: String,
    val description: String?,
    val assignedTo: String,
    val assignedToName: String?,
    val assignedBy: String,
    val assignedByName: String?,
    val loanId: String?,
    val loanCode: String?,
    val dueDate: String?,
    val priority: String,
    val status: String,
    val completedAt: String?,
    val createdAt: String,
    val assignedGroupId: String? = null,
    val assignedGroupName: String? = null,
    val claimedBy: String? = null,
    val claimedByName: String? = null,
    val claimedAt: String? = null,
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
    val automationRuleName: String? = null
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
    val myOpen: Long,
    val myInProgress: Long,
    val myOverdue: Long = 0
)
