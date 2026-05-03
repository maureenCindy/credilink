package com.credilink.controller

import com.credilink.dto.request.CreateLoanCommentRequest
import com.credilink.dto.request.UpdateLoanCommentRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.LoanCommentResponse
import com.credilink.iam.AuthContext
import com.credilink.service.LoanCommentService
import dev.mpofusindie.iam.security.RequiresPermission
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/loans/{loanId}/comments")
class LoanCommentController(
    private val loanCommentService: LoanCommentService,
) {

    /**
     * List the comment thread for a loan, oldest first. Anyone with read access on the loan
     * can view comments — the visibility model deliberately matches the loan itself, since
     * comments are part of the loan's record.
     */
    @GetMapping
    @RequiresPermission(resource = "loans", action = "read")
    fun listComments(
        @PathVariable loanId: UUID,
    ): ResponseEntity<ApiResponse<List<LoanCommentResponse>>> {
        val auth = AuthContext.current()
        val comments = loanCommentService.getComments(loanId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = comments, message = "Success", status = 200))
    }

    /**
     * Add a comment to the loan. Gated by `loans:read` (matches "anyone who can see the loan
     * can comment") rather than a write permission — comment-as-discussion is fundamentally a
     * read-side activity. If we ever need a tighter gate (e.g. read-only reviewers can't
     * comment), introduce a `loans:Comment` permission action.
     */
    @PostMapping
    @RequiresPermission(resource = "loans", action = "read")
    fun addComment(
        @PathVariable loanId: UUID,
        @Valid @RequestBody request: CreateLoanCommentRequest,
    ): ResponseEntity<ApiResponse<LoanCommentResponse>> {
        val auth = AuthContext.current()
        val comment = loanCommentService.addComment(loanId, auth.tenantId, auth.userId, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = comment, message = "Comment added", status = 201))
    }

    @PutMapping("/{commentId}")
    @RequiresPermission(resource = "loans", action = "read")
    fun updateComment(
        @PathVariable loanId: UUID,
        @PathVariable commentId: UUID,
        @Valid @RequestBody request: UpdateLoanCommentRequest,
    ): ResponseEntity<ApiResponse<LoanCommentResponse>> {
        val auth = AuthContext.current()
        val comment = loanCommentService.updateComment(commentId, auth.tenantId, auth.userId, request)
        return ResponseEntity.ok(ApiResponse(data = comment, message = "Comment updated", status = 200))
    }

    @DeleteMapping("/{commentId}")
    @RequiresPermission(resource = "loans", action = "read")
    fun deleteComment(
        @PathVariable loanId: UUID,
        @PathVariable commentId: UUID,
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        loanCommentService.deleteComment(commentId, auth.tenantId, auth.userId, auth.role)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Comment deleted", status = 200))
    }
}
