package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.TaskAttachmentResponse
import com.credilink.exception.ForbiddenException
import com.credilink.security.CustomUserDetails
import com.credilink.service.StaffPermissionService
import com.credilink.service.TaskAttachmentService
import org.springframework.core.io.Resource
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/tasks/{taskId}/attachments")
@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
class TaskAttachmentController(
    private val taskAttachmentService: TaskAttachmentService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun requireAccess(user: CustomUserDetails, entity: String, action: String) {
        if (!staffPermissionService.hasAccess(user.id, user.tenantId, user.role, entity, action)) {
            throw ForbiddenException("You do not have permission to perform this action")
        }
    }

    @GetMapping
    fun getAttachments(
        @PathVariable taskId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<TaskAttachmentResponse>>> {
        requireAccess(user, "tasks", "View Own")
        val attachments = taskAttachmentService.getAttachments(taskId, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = attachments, message = "Success", status = 200))
    }

    @PostMapping
    fun uploadAttachment(
        @PathVariable taskId: UUID,
        @RequestParam file: MultipartFile,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TaskAttachmentResponse>> {
        requireAccess(user, "tasks", "Create")
        val attachment = taskAttachmentService.uploadAttachment(taskId, user.tenantId, user.id, file)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = attachment, message = "Attachment uploaded", status = 201))
    }

    @GetMapping("/{attachmentId}/download")
    fun downloadAttachment(
        @PathVariable taskId: UUID,
        @PathVariable attachmentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<Resource> {
        requireAccess(user, "tasks", "View Own")
        val (resource, attachment) = taskAttachmentService.downloadAttachment(taskId, attachmentId, user.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(attachment.mimeType ?: "application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${attachment.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/{attachmentId}")
    fun deleteAttachment(
        @PathVariable taskId: UUID,
        @PathVariable attachmentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        requireAccess(user, "tasks", "Create")
        taskAttachmentService.deleteAttachment(taskId, attachmentId, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Attachment deleted", status = 200))
    }
}
