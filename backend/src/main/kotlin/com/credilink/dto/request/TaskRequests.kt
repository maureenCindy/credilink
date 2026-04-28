package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateTaskRequest(
    @field:NotBlank(message = "Title is required")
    @field:Size(max = 255, message = "Title must be at most 255 characters")
    val title: String,

    @field:Size(max = 2000, message = "Description must be at most 2000 characters")
    val description: String? = null,

    val assignedTo: String? = null,

    val assignedRoles: List<String>? = null,

    val loanId: String? = null,

    val paymentId: String? = null,

    val lenderId: String? = null,

    @field:Size(max = 30, message = "Due date must be at most 30 characters")
    val dueDate: String? = null,

    @field:NotBlank(message = "Priority is required")
    @field:Size(max = 50, message = "Priority must be at most 50 characters")
    val priority: String,

    val parentTaskId: String? = null,

    @field:Size(max = 50, message = "Category must be at most 50 characters")
    val category: String? = null
)

data class UpdateTaskRequest(
    @field:Size(max = 255, message = "Title must be at most 255 characters")
    val title: String? = null,

    @field:Size(max = 2000, message = "Description must be at most 2000 characters")
    val description: String? = null,

    val assignedTo: String? = null,

    val assignedRoles: List<String>? = null,

    val loanId: String? = null,

    val paymentId: String? = null,

    val lenderId: String? = null,

    @field:Size(max = 30, message = "Due date must be at most 30 characters")
    val dueDate: String? = null,

    @field:Size(max = 50, message = "Priority must be at most 50 characters")
    val priority: String? = null,

    @field:Size(max = 50, message = "Category must be at most 50 characters")
    val category: String? = null
)

data class ReassignTaskRequest(
    val assignedTo: String? = null,
    val assignedRoles: List<String>? = null
)

data class BulkReassignRequest(
    val taskIds: List<String>,
    val assignedTo: String? = null,
    val assignedRoles: List<String>? = null
)

data class CreateTaskReminderRequest(
    @field:Size(max = 30, message = "Scheduled at must be at most 30 characters")
    val scheduledAt: String,
    @field:Size(max = 50, message = "Channel must be at most 50 characters")
    val channel: String = "IN_APP"
)

data class UpdateTaskStatusRequest(
    @field:NotBlank(message = "Status is required")
    @field:Size(max = 50, message = "Status must be at most 50 characters")
    val status: String,
    /** Optional explicit closureReason — used when status=COMPLETED and the caller wants to record a specific reason (e.g. PAID_OFFLINE). Falls back to MANUALLY_COMPLETED. */
    @field:Size(max = 30, message = "Closure reason must be at most 30 characters")
    val closureReason: String? = null,
    /** Optional free-text note attached to the status change for audit. */
    @field:Size(max = 500, message = "Note must be at most 500 characters")
    val note: String? = null,
)
