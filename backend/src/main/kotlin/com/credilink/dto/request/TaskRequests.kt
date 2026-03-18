package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class CreateTaskRequest(
    @field:NotBlank(message = "Title is required")
    val title: String,

    val description: String? = null,

    val assignedTo: String? = null,

    val assignedGroupId: String? = null,

    val loanId: String? = null,

    val dueDate: String? = null,

    @field:NotBlank(message = "Priority is required")
    val priority: String,

    val parentTaskId: String? = null,

    val category: String? = null
)

data class UpdateTaskRequest(
    @field:NotBlank(message = "Title is required")
    val title: String,

    val description: String? = null,

    val assignedTo: String? = null,

    val assignedGroupId: String? = null,

    val loanId: String? = null,

    val dueDate: String? = null,

    @field:NotBlank(message = "Priority is required")
    val priority: String,

    val category: String? = null
)

data class ReassignTaskRequest(
    val assignedTo: String? = null,
    val assignedGroupId: String? = null
)

data class BulkReassignRequest(
    val taskIds: List<String>,
    val assignedTo: String? = null,
    val assignedGroupId: String? = null
)

data class CreateTaskReminderRequest(
    val scheduledAt: String,
    val channel: String = "IN_APP"
)

data class UpdateTaskStatusRequest(
    @field:NotBlank(message = "Status is required")
    val status: String
)
