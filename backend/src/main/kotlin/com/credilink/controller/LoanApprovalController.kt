package com.credilink.controller

import com.credilink.dto.request.ApprovalDecisionRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.LoanApprovalSummary
import com.credilink.iam.AuthContext
import com.credilink.service.LoanApprovalService
import dev.mpofusindie.iam.security.RequiresPermission
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/loans/{id}/approvals")
class LoanApprovalController(
    private val approvalService: LoanApprovalService,
) {

    @GetMapping
    @RequiresPermission(resource = "loans", action = "read")
    fun list(@PathVariable id: UUID): ResponseEntity<ApiResponse<LoanApprovalSummary>> {
        val auth = AuthContext.current()
        val summary = approvalService.getApprovals(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Success", status = 200))
    }

    @PostMapping("/submit")
    @RequiresPermission(resource = "loans", action = "update")
    fun submit(@PathVariable id: UUID): ResponseEntity<ApiResponse<LoanApprovalSummary>> {
        val auth = AuthContext.current()
        val summary = approvalService.submit(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Submitted for approval", status = 200))
    }

    @DeleteMapping("/submit")
    @RequiresPermission(resource = "loans", action = "update")
    fun recall(@PathVariable id: UUID): ResponseEntity<ApiResponse<LoanApprovalSummary>> {
        val auth = AuthContext.current()
        val summary = approvalService.recall(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Submission recalled", status = 200))
    }

    @PostMapping("/approve")
    @RequiresPermission(resource = "loans", action = "activate")
    fun approve(
        @PathVariable id: UUID,
        @Valid @RequestBody(required = false) request: ApprovalDecisionRequest?,
    ): ResponseEntity<ApiResponse<LoanApprovalSummary>> {
        val auth = AuthContext.current()
        val summary = approvalService.approve(id, auth.tenantId, request ?: ApprovalDecisionRequest())
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Approved", status = 200))
    }

    @PostMapping("/reject")
    @RequiresPermission(resource = "loans", action = "activate")
    fun reject(
        @PathVariable id: UUID,
        @Valid @RequestBody request: ApprovalDecisionRequest,
    ): ResponseEntity<ApiResponse<LoanApprovalSummary>> {
        val auth = AuthContext.current()
        val summary = approvalService.reject(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Rejected", status = 200))
    }
}
