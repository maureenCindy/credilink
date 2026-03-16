package com.credilink.controller

import com.credilink.dto.request.CreateTaskCommentRequest
import com.credilink.dto.request.UpdateTaskCommentRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.TaskCommentResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.TaskCommentService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/tasks/{taskId}/comments")
class TaskCommentController(
    private val taskCommentService: TaskCommentService
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getComments(
        @PathVariable taskId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskCommentResponse>>> {
        val comments = taskCommentService.getComments(taskId, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = comments, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun addComment(
        @PathVariable taskId: UUID,
        @Valid @RequestBody request: CreateTaskCommentRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskCommentResponse>> {
        val comment = taskCommentService.addComment(taskId, user.tenantId, user.id, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = comment, message = "Comment added", status = 201))
    }

    @PutMapping("/{commentId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateComment(
        @PathVariable taskId: UUID,
        @PathVariable commentId: UUID,
        @Valid @RequestBody request: UpdateTaskCommentRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskCommentResponse>> {
        val comment = taskCommentService.updateComment(commentId, user.tenantId, user.id, request)
        return ResponseEntity.ok(ApiResponse(data = comment, message = "Comment updated", status = 200))
    }

    @DeleteMapping("/{commentId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun deleteComment(
        @PathVariable taskId: UUID,
        @PathVariable commentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        val role = user.authorities.firstOrNull()?.authority?.removePrefix("ROLE_") ?: ""
        taskCommentService.deleteComment(commentId, user.tenantId, user.id, role)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Comment deleted", status = 200))
    }
}
