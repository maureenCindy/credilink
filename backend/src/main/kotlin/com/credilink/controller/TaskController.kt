package com.credilink.controller

import com.credilink.dto.request.CreateTaskRequest
import com.credilink.dto.request.ReassignTaskRequest
import com.credilink.dto.request.UpdateTaskRequest
import com.credilink.dto.request.UpdateTaskStatusRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.TaskResponse
import com.credilink.dto.response.TaskSummaryResponse
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.security.CustomUserDetails
import com.credilink.exception.ForbiddenException
import com.credilink.service.StaffPermissionService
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
    private val taskService: TaskService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun requireAccess(user: CustomUserDetails, entity: String, action: String) {
        if (!staffPermissionService.hasAccess(user.id, user.tenantId, user.role, entity, action)) {
            throw ForbiddenException("You do not have permission to perform this action")
        }
    }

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
        requireAccess(user, "tasks", "View Own")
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
        requireAccess(user, "tasks", "View Own")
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
        requireAccess(user, "tasks", "View Own")
        val summary = taskService.getTaskSummary(user.tenantId, user.id, userGroupIds(user))
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        requireAccess(user, "tasks", "View Own")
        val task = taskService.getTask(id, user.tenantId, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = task, message = "Success", status = 200))
    }

    @GetMapping("/{id}/subtasks")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getSubTasks(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskResponse>>> {
        requireAccess(user, "tasks", "View Own")
        val subTasks = taskService.getSubTasks(id, user.tenantId, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = subTasks, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createTask(
        @Valid @RequestBody request: CreateTaskRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        requireAccess(user, "tasks", "Create")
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
        requireAccess(user, "tasks", "Create")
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
        requireAccess(user, "tasks", "Mark Complete")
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
        requireAccess(user, "tasks", "Create")
        val task = taskService.reassignTask(id, user.tenantId, request, user.id)
        return ResponseEntity.ok(ApiResponse(data = task, message = "Task reassigned", status = 200))
    }

    @PatchMapping("/{id}/claim")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun claimTask(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskResponse>> {
        requireAccess(user, "tasks", "View Own")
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
