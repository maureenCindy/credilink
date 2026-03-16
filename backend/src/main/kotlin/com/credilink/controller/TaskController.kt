package com.credilink.controller

import com.credilink.dto.request.CreateTaskRequest
import com.credilink.dto.request.UpdateTaskRequest
import com.credilink.dto.request.UpdateTaskStatusRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.TaskResponse
import com.credilink.dto.response.TaskSummaryResponse
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.security.CustomUserDetails
import com.credilink.service.TaskService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/tasks")
class TaskController(
    private val taskService: TaskService
) {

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
        val (tasks, pagination) = taskService.getTasks(
            user.tenantId, search, status, priority, assignedTo, loanId, pageable,
            parentOnly = parentOnly, category = category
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
        val (tasks, pagination) = taskService.getTasks(user.tenantId, null, null, null, user.id, null, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = tasks, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTaskSummary(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskSummaryResponse>> {
        val summary = taskService.getTaskSummary(user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val task = taskService.getTask(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Success", status = 200))
    }

    @GetMapping("/{id}/subtasks")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getSubTasks(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        val subTasks = taskService.getSubTasks(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = subTasks, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createTask(
        @Valid @RequestBody request: CreateTaskRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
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
        val task = taskService.updateStatus(id, user.tenantId, TaskStatus.valueOf(request.status), user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task status updated", status = 200))
    }

    @PatchMapping("/{id}/claim")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun claimTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        val task = taskService.claimTask(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task claimed", status = 200))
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
