package com.credilink.mapper

import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.dto.response.TaskResponse
import com.credilink.entity.Task
import com.credilink.permission.ResponseShaper

fun Task.toResponse(
    assignedToName: String? = null,
    assignedByName: String? = null,
    loanCode: String? = null,
    completedByName: String? = null,
    subTaskCount: Long = 0,
    completedSubTaskCount: Long = 0,
    commentCount: Long = 0,
    attachmentCount: Long = 0,
    paymentInstructions: PaymentInstructionsResponse? = null,
    reminderTotalCount: Long = 0,
    reminderSentCount: Long = 0,
    nextReminderAt: String? = null,
    masker: ResponseShaper = ResponseShaper.OWNER_BYPASS
): TaskResponse {
    val m = ResponseShaper.MASKED
    return TaskResponse(
        id = id.toString(),
        title = title!!,
        description = masker.mask("tasks", "full", description, m),
        assignedTo = assignedTo?.toString() ?: "",
        assignedToName = assignedToName,
        assignedBy = assignedBy.toString(),
        assignedByName = masker.mask("tasks", "full", assignedByName, m),
        loanId = loanId?.toString(),
        loanCode = loanCode,
        dueDate = dueDate?.toString(),
        priority = if (masker.canSee("tasks", "full")) priority.name else m,
        status = status.name,
        completedAt = completedAt?.toString(),
        createdAt = createdAt.toString(),
        assignedRole = assignedRole,
        parentTaskId = parentTaskId?.toString(),
        category = category?.name,
        subTaskCount = subTaskCount,
        completedSubTaskCount = completedSubTaskCount,
        commentCount = commentCount,
        attachmentCount = attachmentCount,
        paymentInstructions = paymentInstructions,
        completedBy = completedBy?.toString(),
        completedByName = completedByName,
        automationRuleId = automationRuleId?.toString(),
        automationRuleName = automationRuleName,
        reminderTotalCount = reminderTotalCount,
        reminderSentCount = reminderSentCount,
        nextReminderAt = nextReminderAt,
        closureReason = closureReason?.name,
    )
}
