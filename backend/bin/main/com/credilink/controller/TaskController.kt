package com.credilink.controller

import com.credilink.dto.request.BulkReassignRequest
import com.credilink.dto.request.CreateTaskRequest
import com.credilink.dto.request.CreateTaskReminderRequest
import com.credilink.dto.request.ReassignTaskRequest
import com.credilink.dto.request.UpdateTaskRequest
import com.credilink.dto.request.UpdateTaskStatusRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuditLogResponse
import com.credilink.dto.response.TaskReminderResponse
import com.credilink.dto.response.TaskResponse
import com.credilink.dto.response.TaskStatusHistoryResponse
import com.credilink.dto.response.TaskSummaryResponse
import com.credilink.entity.TaskReminder
import com.credilink.enums.NotificationChannel
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.exception.ResourceNotFoundException
import com.credilink.iam.AuthContext
import com.credilink.repository.TaskReminderRepository
import com.credilink.repository.UserRepository
import com.credilink.service.AuditService
import dev.mpofusindie.iam.security.RequiresPermission
import com.credilink.service.StaffPermissionService
import com.credilink.service.TaskExportService
import com.credilink.service.TaskService
import com.credilink.service.TaskStatusHistoryService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.time.Instant
import java.util.UUID

@RestController
@RequestMapping("/api/v1/tasks")
class TaskController(
    private val taskService: TaskService,
    private val staffPermissionService: StaffPermissionService,
    private val taskReminderRepository: TaskReminderRepository,
    private val userRepository: UserRepository,
    private val auditService: AuditService,
    private val taskExportService: TaskExportService,
    private val taskStatusHistoryService: TaskStatusHistoryService,
    private val taskRepository: com.credilink.repository.TaskRepository,
    private val loanRepository: com.credilink.repository.LoanRepository,
    private val paymentMethodService: com.credilink.service.LenderPaymentMethodService,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
) {
    private fun shaperFor(auth: AuthContext) =
        staffPermissionService.getResponseShaper(auth.userId, auth.tenantId, auth.role)

    private fun userRole(auth: AuthContext): String = auth.role

    @GetMapping
    @RequiresPermission(resource = "tasks", action = "read")
    fun getTasks(
        @RequestParam(required = false) status: TaskStatus?,
        @RequestParam(required = false) priority: TaskPriority?,
        @RequestParam(required = false) assignedTo: UUID?,
        @RequestParam(required = false) loanId: UUID?,
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false, defaultValue = "false") parentOnly: Boolean,
        @RequestParam(required = false) category: TaskCategory?,
        @RequestParam(required = false, defaultValue = "false") unassigned: Boolean,
        @RequestParam(required = false, defaultValue = "false") overdue: Boolean,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        val auth = AuthContext.current()
        val masker = shaperFor(auth)

        // Explicit unassigned-only mode (the "Unassigned" pill on the task list page) wins:
        // ignore auto-scoping and show every task with assignedTo IS NULL. Otherwise:
        //   - canViewAll: show everything
        //   - else: scope to the caller's own tasks + role-tagged unclaimed tasks
        val canViewAll = staffPermissionService.hasAccess(auth.userId, auth.tenantId, auth.role, "tasks", "View All")
        val scopedAssignedTo = when {
            unassigned -> null
            canViewAll -> assignedTo
            else -> assignedTo ?: auth.userId
        }
        val effectiveIncludeUnassigned = unassigned || (!canViewAll && assignedTo == null)

        val (tasks, pagination) = taskService.getTasks(
            auth.tenantId, search, status, priority, scopedAssignedTo, loanId, pageable,
            parentOnly = parentOnly, category = category, masker = masker,
            assignedRole = null, portfolioId = portfolioId, includeUnassigned = effectiveIncludeUnassigned,
            overdue = overdue
        )
        return ResponseEntity.ok(
            ApiResponse(data = tasks, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/my")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getMyTasks(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        val auth = AuthContext.current()
        // activeOnly=true so this matches the My Tasks pill count (myOpen + myInProgress).
        // Completed tasks live under the Completed pill, not in the personal active queue.
        val (tasks, pagination) = taskService.getTasks(
            auth.tenantId, null, null, null, auth.userId, null, pageable,
            masker = shaperFor(auth), assignedRole = userRole(auth), portfolioId = portfolioId,
            activeOnly = true,
        )
        return ResponseEntity.ok(
            ApiResponse(data = tasks, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/summary")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getTaskSummary(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<TaskSummaryResponse>> {
        val auth = AuthContext.current()
        // Resolve "today" against the active portfolio's timezone so overdue/due-today bands
        // line up with the user's local calendar day rather than the server's UTC day. Falls
        // back to UTC when no portfolio is in scope (tenant-wide view).
        val tz = portfolioId?.let { portfolioRepository.findByIdAndTenantId(it, auth.tenantId)?.timezone }
        val today = com.credilink.util.AnalyticsHelpers.todayIn(tz)
        val summary = taskService.getTaskSummary(auth.tenantId, auth.userId, userRole(auth), today)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getTask(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val auth = AuthContext.current()
        val task = taskService.getTask(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = task, message = "Success", status = 200))
    }

    @GetMapping("/{id}/subtasks")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getSubTasks(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        val auth = AuthContext.current()
        val subTasks = taskService.getSubTasks(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = subTasks, message = "Success", status = 200))
    }

    @GetMapping("/{id}/history")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getStatusHistory(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<TaskStatusHistoryResponse>>> {
        val auth = AuthContext.current()
        val history = taskStatusHistoryService.getHistory(id, auth.tenantId)
        val userIds = history.mapNotNull { it.changedBy }.distinct()
        val userMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()
        val responses = history.map {
            TaskStatusHistoryResponse(
                id = it.id.toString(),
                taskId = it.taskId.toString(),
                fromStatus = it.fromStatus,
                toStatus = it.toStatus!!,
                changedBy = it.changedBy?.toString(),
                changedByName = it.changedBy?.let { cb -> userMap[cb] },
                changedAt = it.changedAt.toString()
            )
        }
        return ResponseEntity.ok(ApiResponse(data = responses, message = "Success", status = 200))
    }

    @PostMapping
    @RequiresPermission(resource = "tasks", action = "create")
    fun createTask(
        @Valid @RequestBody request: CreateTaskRequest
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val auth = AuthContext.current()
        val task = taskService.createTask(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = task, message = "Task created", status = 201))
    }

    @PutMapping("/{id}")
    @RequiresPermission(resource = "tasks", action = "update")
    fun updateTask(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateTaskRequest
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val auth = AuthContext.current()
        val task = taskService.updateTask(id, auth.tenantId, request, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task updated", status = 200))
    }

    @PatchMapping("/{id}/status")
    @RequiresPermission(resource = "tasks", action = "update")
    fun updateTaskStatus(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateTaskStatusRequest
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val auth = AuthContext.current()
        val closureReason = request.closureReason?.takeIf { it.isNotBlank() }?.let {
            runCatching { com.credilink.enums.TaskClosureReason.valueOf(it) }.getOrNull()
        }
        val task = taskService.updateStatus(
            id, auth.tenantId, TaskStatus.valueOf(request.status), auth.userId,
            closureReason = closureReason, note = request.note?.takeIf { it.isNotBlank() },
        )
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task status updated", status = 200))
    }

    @PatchMapping("/{id}/reassign")
    @RequiresPermission(resource = "tasks", action = "update")
    fun reassignTask(
        @PathVariable id: UUID,
        @Valid @RequestBody request: ReassignTaskRequest
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val auth = AuthContext.current()
        val task = taskService.reassignTask(id, auth.tenantId, request, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task reassigned", status = 200))
    }

    @PatchMapping("/{id}/claim")
    @RequiresPermission(resource = "tasks", action = "update")
    fun claimTask(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val auth = AuthContext.current()
        val task = taskService.claimTask(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task claimed", status = 200))
    }

    @PatchMapping("/bulk-reassign")
    @RequiresPermission(resource = "tasks", action = "update")
    fun bulkReassign(
        @Valid @RequestBody request: BulkReassignRequest
    ): ResponseEntity<ApiResponse<Map<String, Int>>> {
        val auth = AuthContext.current()
        val count = taskService.bulkReassign(auth.tenantId, request, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = mapOf("reassigned" to count), message = "$count task(s) reassigned", status = 200))
    }

    @GetMapping("/export")
    @RequiresPermission(resource = "tasks", action = "read")
    fun exportCsv(
        @RequestParam(required = false) status: TaskStatus?,
        @RequestParam(required = false) priority: TaskPriority?,
        @RequestParam(required = false) category: TaskCategory?,
        @RequestParam(required = false) search: String?
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        val csv = taskExportService.exportCsv(auth.tenantId, auth.userId, status, priority, category, search)
        val headers = HttpHeaders().apply {
            contentType = MediaType.parseMediaType("text/csv")
            set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"tasks-export.csv\"")
        }
        return ResponseEntity.ok().headers(headers).body(csv)
    }

    @GetMapping("/{id}/reminders")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getReminders(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<TaskReminderResponse>>> {
        val auth = AuthContext.current()
        val reminders = taskReminderRepository.findByTaskIdAndTenantIdOrderByScheduledAtAsc(id, auth.tenantId)
        val responses = reminders.map {
            TaskReminderResponse(
                id = it.id.toString(),
                taskId = it.taskId.toString(),
                scheduledAt = it.scheduledAt.toString(),
                sentAt = it.sentAt?.toString(),
                channel = it.channel.name,
                createdAt = it.createdAt.toString()
            )
        }
        return ResponseEntity.ok(ApiResponse(data = responses, message = "Success", status = 200))
    }

    @PostMapping("/{id}/reminders")
    @RequiresPermission(resource = "tasks", action = "create")
    fun addReminder(
        @PathVariable id: UUID,
        @Valid @RequestBody request: CreateTaskReminderRequest
    ): ResponseEntity<ApiResponse<TaskReminderResponse>> {
        val auth = AuthContext.current()
        // Verify task exists
        taskService.getTask(id, auth.tenantId)
        val reminder = TaskReminder().apply {
            this.tenantId = auth.tenantId
            this.taskId = id
            this.userId = auth.userId
            this.scheduledAt = Instant.parse(request.scheduledAt)
            this.channel = NotificationChannel.valueOf(request.channel)
        }
        val saved = taskReminderRepository.save(reminder)
        val response = TaskReminderResponse(
            id = saved.id.toString(),
            taskId = saved.taskId.toString(),
            scheduledAt = saved.scheduledAt.toString(),
            sentAt = null,
            channel = saved.channel.name,
            createdAt = saved.createdAt.toString()
        )
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = response, message = "Reminder created", status = 201))
    }

    @DeleteMapping("/{id}/reminders/{reminderId}")
    @RequiresPermission(resource = "tasks", action = "delete")
    fun deleteReminder(
        @PathVariable id: UUID,
        @PathVariable reminderId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val reminder = taskReminderRepository.findByIdAndTenantId(reminderId, auth.tenantId)
            ?: throw ResourceNotFoundException("Reminder not found")
        taskReminderRepository.delete(reminder)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Reminder deleted", status = 200))
    }

    /**
     * Task-scoped "Update payment details" — collects new payment method details from the
     * task executor's perspective and sets them as the lender's default. Frontend never
     * exposes the lender concept; this endpoint hides the resolution from task → loan →
     * lender so the UI can stay framed as "the payment details for this task."
     */
    @PutMapping("/{id}/payment-method")
    @RequiresPermission(resource = "tasks", action = "update")
    fun updateTaskPaymentMethod(
        @PathVariable id: UUID,
        @Valid @RequestBody request: com.credilink.dto.request.CreateLenderPaymentMethodRequest,
    ): ResponseEntity<ApiResponse<com.credilink.dto.response.LenderPaymentMethodResponse>> {
        val auth = AuthContext.current()
        val task = taskRepository.findByIdAndTenantId(id, auth.tenantId)
            ?: throw ResourceNotFoundException("Task not found")
        val loanId = task.loanId
            ?: throw com.credilink.exception.BadRequestException("Task is not linked to a loan")
        val loan = loanRepository.findByIdAndTenantId(loanId, auth.tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        val lenderId = loan.lender?.id
            ?: throw com.credilink.exception.BadRequestException("Loan has no lender on file")

        val updated = paymentMethodService.upsertDefaultPaymentMethod(lenderId, auth.tenantId, request)

        auditService.log(
            tenantId = auth.tenantId,
            userId = auth.userId,
            action = com.credilink.enums.AuditAction.UPDATE,
            entityType = "Task",
            entityId = id,
            description = "Updated payment details from task '${task.title}'"
        )
        return ResponseEntity.ok(ApiResponse(data = updated, message = "Payment details updated", status = 200))
    }

    @GetMapping("/{id}/activity")
    @RequiresPermission(resource = "tasks", action = "read")
    fun getActivity(
        @PathVariable id: UUID,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<AuditLogResponse>>> {
        val auth = AuthContext.current()
        val page = auditService.getEntityAuditLogs(auth.tenantId, "Task", id, pageable)
        // Resolve user names
        val userIds = page.content.mapNotNull { it.userId }.distinct()
        val userMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()
        val responses = page.content.map { log ->
            AuditLogResponse(
                id = log.id.toString(),
                userId = log.userId?.toString(),
                action = log.action?.name ?: "",
                entityType = log.entityType ?: "",
                entityId = log.entityId?.toString(),
                description = log.description,
                beforeState = log.beforeState,
                afterState = log.afterState,
                createdAt = log.createdAt.toString()
            )
        }
        val pagination = com.credilink.dto.response.PaginationInfo(
            page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast
        )
        return ResponseEntity.ok(ApiResponse(data = responses, message = "Success", status = 200, pagination = pagination))
    }

    @DeleteMapping("/{id}")
    @RequiresPermission(resource = "tasks", action = "delete")
    fun deleteTask(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        taskService.deleteTask(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Task deleted", status = 200))
    }
}
