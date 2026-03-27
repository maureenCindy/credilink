package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.TaskAttachmentResponse
import com.credilink.iam.AuthContext
import com.credilink.service.TaskAttachmentService
import org.springframework.core.io.Resource
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/tasks/{taskId}/attachments")
@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
class TaskAttachmentController(
    private val taskAttachmentService: TaskAttachmentService
) {
    @GetMapping
    fun getAttachments(
        @PathVariable taskId: UUID
    ): ResponseEntity<ApiResponse<List<TaskAttachmentResponse>>> {
        val auth = AuthContext.current()
        val attachments = taskAttachmentService.getAttachments(taskId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = attachments, message = "Success", status = 200))
    }

    @PostMapping
    fun uploadAttachment(
        @PathVariable taskId: UUID,
        @RequestParam file: MultipartFile
    ): ResponseEntity<ApiResponse<TaskAttachmentResponse>> {
        val auth = AuthContext.current()
        val attachment = taskAttachmentService.uploadAttachment(taskId, auth.tenantId, auth.userId, file)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = attachment, message = "Attachment uploaded", status = 201))
    }

    @GetMapping("/{attachmentId}/download")
    fun downloadAttachment(
        @PathVariable taskId: UUID,
        @PathVariable attachmentId: UUID
    ): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        val (resource, attachment) = taskAttachmentService.downloadAttachment(taskId, attachmentId, auth.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(attachment.mimeType ?: "application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${attachment.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/{attachmentId}")
    fun deleteAttachment(
        @PathVariable taskId: UUID,
        @PathVariable attachmentId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        taskAttachmentService.deleteAttachment(taskId, attachmentId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Attachment deleted", status = 200))
    }
}
