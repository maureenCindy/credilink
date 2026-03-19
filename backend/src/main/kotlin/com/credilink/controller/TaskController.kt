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
import com.credilink.repository.TaskReminderRepository
import com.credilink.repository.UserRepository
import com.credilink.security.CustomUserDetails
import com.credilink.service.AuditService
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
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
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
    private val taskStatusHistoryService: TaskStatusHistoryService
) {
    private fun shaperFor(user: CustomUserDetails) =
        staffPermissionService.getResponseShaper(user.id, user.tenantId, user.role)

    private fun userGroupIds(user: CustomUserDetails): List<UUID> {
        val memberships = staffPermissionService.getUserGroupIds(user.id)
        return memberships
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTasks(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) status: TaskStatus?,
        @RequestParam(required = false) priority: TaskPriority?,
        @RequestParam(required = false) assignedTo: UUID?,
        @RequestParam(required = false) loanId: UUID?,
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false, defaultValue = "false") parentOnly: Boolean,
        @RequestParam(required = false) category: TaskCategory?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val masker = shaperFor(user)

        // If user has "View All", show everything. Otherwise scope to own + group tasks.
        val canViewAll = staffPermissionService.hasAccess(user.id, user.tenantId, user.role, "tasks", "View All")
        val scopedAssignedTo = if (canViewAll) assignedTo else (assignedTo ?: user.id)
        val scopedGroupIds = if (canViewAll) null else userGroupIds(user)

        val (tasks, pagination) = taskService.getTasks(
            user.tenantId, search, status, priority, scopedAssignedTo, loanId, pageable,
            parentOnly = parentOnly, category = category, masker = masker,
            assignedGroupIds = scopedGroupIds
        )
        return ResponseEntity.ok(
            ApiResponse(data = tasks, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getMyTasks(
        @AuthenticationPrincipal user: CustomUserDetails,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val groupIds = userGroupIds(user)
        val (tasks, pagination) = taskService.getTasks(
            user.tenantId, null, null, null, user.id, null, pageable,
            masker = shaperFor(user), assignedGroupIds = groupIds
        )
        return ResponseEntity.ok(
            ApiResponse(data = tasks, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTaskSummary(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskSummaryResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val summary = taskService.getTaskSummary(user.tenantId, user.id, userGroupIds(user))
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val task = taskService.getTask(id, user.tenantId, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = task, message = "Success", status = 200))
    }

    @GetMapping("/{id}/subtasks")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getSubTasks(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val subTasks = taskService.getSubTasks(id, user.tenantId, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = subTasks, message = "Success", status = 200))
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getStatusHistory(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskStatusHistoryResponse>>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val history = taskStatusHistoryService.getHistory(id, user.tenantId)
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
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createTask(
        @Valid @RequestBody request: CreateTaskRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "Create")
        val task = taskService.createTask(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = task, message = "Task created", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateTask(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateTaskRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "Create")
        val task = taskService.updateTask(id, user.tenantId, request, user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task updated", status = 200))
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateTaskStatus(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateTaskStatusRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "Mark Complete")
        val task = taskService.updateStatus(id, user.tenantId, TaskStatus.valueOf(request.status), user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task status updated", status = 200))
    }

    @PatchMapping("/{id}/reassign")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun reassignTask(
        @PathVariable id: UUID,
        @Valid @RequestBody request: ReassignTaskRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "Create")
        val task = taskService.reassignTask(id, user.tenantId, request, user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task reassigned", status = 200))
    }

    @PatchMapping("/{id}/claim")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun claimTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val task = taskService.claimTask(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task claimed", status = 200))
    }

    @PatchMapping("/bulk-reassign")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun bulkReassign(
        @Valid @RequestBody request: BulkReassignRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Map<String, Int>>> {
        staffPermissionService.requireAccess(user,"tasks", "Create")
        val count = taskService.bulkReassign(user.tenantId, request, user.id)
        return ResponseEntity.ok(ApiResponse(data = mapOf("reassigned" to count), message = "$count task(s) reassigned", status = 200))
    }

    @GetMapping("/export")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun exportCsv(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) status: TaskStatus?,
        @RequestParam(required = false) priority: TaskPriority?,
        @RequestParam(required = false) category: TaskCategory?,
        @RequestParam(required = false) search: String?
    ): ResponseEntity<ByteArray> {
        staffPermissionService.requireAccess(user,"tasks", "View All")
        val csv = taskExportService.exportCsv(user.tenantId, user.id, status, priority, category, search)
        val headers = HttpHeaders().apply {
            contentType = MediaType.parseMediaType("text/csv")
            set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"tasks-export.csv\"")
        }
        return ResponseEntity.ok().headers(headers).body(csv)
    }

    @GetMapping("/{id}/reminders")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getReminders(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskReminderResponse>>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val reminders = taskReminderRepository.findByTaskIdAndTenantIdOrderByScheduledAtAsc(id, user.tenantId)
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
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun addReminder(
        @PathVariable id: UUID,
        @Valid @RequestBody request: CreateTaskReminderRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskReminderResponse>> {
        staffPermissionService.requireAccess(user,"tasks", "Create")
        // Verify task exists
        taskService.getTask(id, user.tenantId)
        val reminder = TaskReminder().apply {
            this.tenantId = user.tenantId
            this.taskId = id
            this.userId = user.id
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
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun deleteReminder(
        @PathVariable id: UUID,
        @PathVariable reminderId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        staffPermissionService.requireAccess(user,"tasks", "Create")
        val reminder = taskReminderRepository.findByIdAndTenantId(reminderId, user.tenantId)
            ?: throw ResourceNotFoundException("Reminder not found")
        taskReminderRepository.delete(reminder)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Reminder deleted", status = 200))
    }

    @GetMapping("/{id}/activity")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getActivity(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<AuditLogResponse>>> {
        staffPermissionService.requireAccess(user,"tasks", "View Own")
        val page = auditService.getEntityAuditLogs(user.tenantId, "Task", id, pageable)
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
    @PreAuthorize("hasAnyRole('OWNER')")
    fun deleteTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        taskService.deleteTask(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Task deleted", status = 200))
    }
}
