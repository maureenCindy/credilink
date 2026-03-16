package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class CreateTaskRequest(
    @field:NotBlank(message = "Title is required")
    val title: String,

    val description: String? = null,

    @field:NotBlank(message = "Assigned user is required")
    val assignedTo: String,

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

    @field:NotBlank(message = "Assigned user is required")
    val assignedTo: String,

    val loanId: String? = null,

    val dueDate: String? = null,

    @field:NotBlank(message = "Priority is required")
    val priority: String
)

data class UpdateTaskStatusRequest(
    @field:NotBlank(message = "Status is required")
    val status: String
)
