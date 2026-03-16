package com.credilink.service

import com.credilink.dto.response.TaskAttachmentResponse
import com.credilink.entity.TaskAttachment
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.TaskAttachmentRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.UserRepository
import org.springframework.core.io.Resource
import org.springframework.core.io.UrlResource
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.nio.file.Paths
import java.time.Instant
import java.util.UUID

@Service
class TaskAttachmentService(
    private val taskAttachmentRepository: TaskAttachmentRepository,
    private val taskRepository: TaskRepository,
    private val fileStorageService: FileStorageService,
    private val userRepository: UserRepository
) {

    @Transactional
    fun uploadAttachment(
        taskId: UUID,
        tenantId: UUID,
        userId: UUID,
        file: MultipartFile
    ): TaskAttachmentResponse {
        taskRepository.findByIdAndTenantId(taskId, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val filePath = fileStorageService.store(file, tenantId, "task/$taskId")

        val attachment = TaskAttachment().apply {
            this.tenantId = tenantId
            this.taskId = taskId
            this.fileName = file.originalFilename ?: "unknown"
            this.filePath = filePath
            this.fileSize = file.size
            this.mimeType = file.contentType
            this.uploadedBy = userId
            this.uploadedAt = Instant.now()
        }

        val saved = taskAttachmentRepository.save(attachment)
        val uploaderName = userRepository.findById(userId).orElse(null)
            ?.let { "${it.firstName} ${it.lastName}" }
        return saved.toResponse(uploadedByName = uploaderName)
    }

    @Transactional(readOnly = true)
    fun getAttachments(taskId: UUID, tenantId: UUID): List<TaskAttachmentResponse> {
        taskRepository.findByIdAndTenantId(taskId, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        return taskAttachmentRepository.findByTaskIdAndTenantId(taskId, tenantId).map { attachment ->
            val uploaderName = attachment.uploadedBy?.let { uid ->
                userRepository.findById(uid).orElse(null)?.let { "${it.firstName} ${it.lastName}" }
            }
            attachment.toResponse(uploadedByName = uploaderName)
        }
    }

    @Transactional(readOnly = true)
    fun downloadAttachment(taskId: UUID, attachmentId: UUID, tenantId: UUID): Pair<Resource, TaskAttachment> {
        taskRepository.findByIdAndTenantId(taskId, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val attachment = taskAttachmentRepository.findByIdAndTenantId(attachmentId, tenantId)
            ?: throw ResourceNotFoundException("Attachment not found")

        if (attachment.taskId != taskId) {
            throw ResourceNotFoundException("Attachment not found for this task")
        }

        val path = Paths.get(attachment.filePath!!)
        val resource = UrlResource(path.toUri())

        if (!resource.exists() || !resource.isReadable) {
            throw ResourceNotFoundException("File not found on disk")
        }

        return Pair(resource, attachment)
    }

    @Transactional
    fun deleteAttachment(taskId: UUID, attachmentId: UUID, tenantId: UUID) {
        val attachment = taskAttachmentRepository.findByIdAndTenantId(attachmentId, tenantId)
            ?: throw ResourceNotFoundException("Attachment not found")

        if (attachment.taskId != taskId) {
            throw ResourceNotFoundException("Attachment not found for this task")
        }

        fileStorageService.delete(attachment.filePath!!)
        taskAttachmentRepository.delete(attachment)
    }
}
