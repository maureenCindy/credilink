package com.credilink.mapper

import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.dto.response.TaskResponse
import com.credilink.entity.Task

fun Task.toResponse(
    assignedToName: String? = null,
    assignedByName: String? = null,
    loanCode: String? = null,
    assignedGroupName: String? = null,
    claimedByName: String? = null,
    subTaskCount: Long = 0,
    commentCount: Long = 0,
    attachmentCount: Long = 0,
    paymentInstructions: PaymentInstructionsResponse? = null
) = TaskResponse(
    id = id.toString(),
    title = title!!,
    description = description,
    assignedTo = assignedTo.toString(),
    assignedToName = assignedToName,
    assignedBy = assignedBy.toString(),
    assignedByName = assignedByName,
    loanId = loanId?.toString(),
    loanCode = loanCode,
    dueDate = dueDate?.toString(),
    priority = priority.name,
    status = status.name,
    completedAt = completedAt?.toString(),
    createdAt = createdAt.toString(),
    assignedGroupId = assignedGroupId?.toString(),
    assignedGroupName = assignedGroupName,
    claimedBy = claimedBy?.toString(),
    claimedByName = claimedByName,
    claimedAt = claimedAt?.toString(),
    parentTaskId = parentTaskId?.toString(),
    category = category?.name,
    subTaskCount = subTaskCount,
    commentCount = commentCount,
    attachmentCount = attachmentCount,
    paymentInstructions = paymentInstructions
)
