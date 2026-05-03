package com.credilink.service

import com.credilink.dto.request.CreateLoanCommentRequest
import com.credilink.dto.request.UpdateLoanCommentRequest
import com.credilink.dto.response.LoanCommentResponse
import com.credilink.entity.LoanComment
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.LoanCommentRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class LoanCommentService(
    private val loanCommentRepository: LoanCommentRepository,
    private val loanRepository: LoanRepository,
    private val userRepository: UserRepository,
) {

    @Transactional(readOnly = true)
    fun getComments(loanId: UUID, tenantId: UUID): List<LoanCommentResponse> {
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val comments = loanCommentRepository.findByLoanIdAndTenantIdOrderByCreatedAtAsc(loanId, tenantId)
        // Batch-resolve author names to avoid N+1 user lookups when a thread gets long.
        val authorIds = comments.mapNotNull { it.authorId }.distinct()
        val authorsById = if (authorIds.isNotEmpty()) {
            userRepository.findAllById(authorIds).associateBy { it.id }
        } else emptyMap()
        return comments.map { c ->
            val author = c.authorId?.let { authorsById[it] }
            c.toResponse(authorName = author?.let { "${it.firstName ?: ""} ${it.lastName ?: ""}".trim().ifBlank { null } })
        }
    }

    @Transactional
    fun addComment(
        loanId: UUID,
        tenantId: UUID,
        userId: UUID,
        request: CreateLoanCommentRequest,
    ): LoanCommentResponse {
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val comment = LoanComment().apply {
            this.tenantId = tenantId
            this.loanId = loanId
            this.authorId = userId
            this.content = request.content
        }
        val saved = loanCommentRepository.save(comment)
        val author = userRepository.findById(userId).orElse(null)
        return saved.toResponse(
            authorName = author?.let { "${it.firstName ?: ""} ${it.lastName ?: ""}".trim().ifBlank { null } }
        )
    }

    @Transactional
    fun updateComment(
        commentId: UUID,
        tenantId: UUID,
        userId: UUID,
        request: UpdateLoanCommentRequest,
    ): LoanCommentResponse {
        val comment = loanCommentRepository.findByIdAndTenantId(commentId, tenantId)
            ?: throw ResourceNotFoundException("Comment not found")

        // Edit is author-only by design — even Owner cannot rewrite history. Owner CAN delete
        // (see deleteComment), so the moderation path is: delete the bad comment, ask the
        // author to repost the corrected version. Keeps audit semantics clean.
        if (comment.authorId != userId) {
            throw BadRequestException("Only the author can edit this comment")
        }

        comment.content = request.content
        val saved = loanCommentRepository.save(comment)
        val author = userRepository.findById(userId).orElse(null)
        return saved.toResponse(
            authorName = author?.let { "${it.firstName ?: ""} ${it.lastName ?: ""}".trim().ifBlank { null } }
        )
    }

    @Transactional
    fun deleteComment(commentId: UUID, tenantId: UUID, userId: UUID, userRole: String) {
        val comment = loanCommentRepository.findByIdAndTenantId(commentId, tenantId)
            ?: throw ResourceNotFoundException("Comment not found")

        // Authors can delete their own; Owners can delete any (moderation).
        if (comment.authorId != userId && !userRole.equals("OWNER", ignoreCase = true)) {
            throw BadRequestException("Only the author or an owner can delete this comment")
        }

        loanCommentRepository.delete(comment)
    }
}
