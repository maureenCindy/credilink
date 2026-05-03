package com.credilink.service

import com.credilink.dto.request.CreateTaskCommentRequest
import com.credilink.dto.request.UpdateTaskCommentRequest
import com.credilink.dto.response.TaskCommentResponse
import com.credilink.entity.TaskComment
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.TaskCommentRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class TaskCommentService(
    private val taskCommentRepository: TaskCommentRepository,
    private val taskRepository: TaskRepository,
    private val userRepository: UserRepository
) {

    @Transactional(readOnly = true)
    fun getComments(taskId: UUID, tenantId: UUID): List<TaskCommentResponse> {
        taskRepository.findByIdAndTenantId(taskId, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val comments = taskCommentRepository.findByTaskIdAndTenantIdOrderByCreatedAtAsc(taskId, tenantId)
        return comments.map { comment ->
            val author = comment.authorId?.let { userRepository.findById(it).orElse(null) }
            comment.toResponse(
                authorName = author?.let { "${it.firstName} ${it.lastName}" }
            )
        }
    }

    @Transactional
    fun addComment(taskId: UUID, tenantId: UUID, userId: UUID, request: CreateTaskCommentRequest): TaskCommentResponse {
        taskRepository.findByIdAndTenantId(taskId, tenantId)
            ?: throw ResourceNotFoundException("Task not found")

        val comment = TaskComment().apply {
            this.tenantId = tenantId
            this.taskId = taskId
            this.authorId = userId
            this.content = request.content
        }
        val saved = taskCommentRepository.save(comment)

        val author = userRepository.findById(userId).orElse(null)
        return saved.toResponse(
            authorName = author?.let { "${it.firstName} ${it.lastName}" }
        )
    }

    @Transactional
    fun updateComment(commentId: UUID, tenantId: UUID, userId: UUID, request: UpdateTaskCommentRequest): TaskCommentResponse {
        val comment = taskCommentRepository.findByIdAndTenantId(commentId, tenantId)
            ?: throw ResourceNotFoundException("Comment not found")

        if (comment.authorId != userId) {
            throw BadRequestException("Only the author can edit this comment")
        }

        comment.content = request.content
        val saved = taskCommentRepository.save(comment)

        val author = userRepository.findById(userId).orElse(null)
        return saved.toResponse(
            authorName = author?.let { "${it.firstName} ${it.lastName}" }
        )
    }

    @Transactional
    fun deleteComment(commentId: UUID, tenantId: UUID, userId: UUID, userRole: String) {
        val comment = taskCommentRepository.findByIdAndTenantId(commentId, tenantId)
            ?: throw ResourceNotFoundException("Comment not found")

        if (comment.authorId != userId && !userRole.equals("OWNER", ignoreCase = true)) {
            throw BadRequestException("Only the author or an owner can delete this comment")
        }

        taskCommentRepository.delete(comment)
    }
}
