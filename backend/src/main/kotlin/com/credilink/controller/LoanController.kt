package com.credilink.controller

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.response.*
import com.credilink.security.CustomUserDetails
import com.credilink.enums.LoanStatus
import com.credilink.service.LoanService
import com.credilink.service.RepaymentService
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
@RequestMapping("/api/v1/loans")
class LoanController(
    private val loanService: LoanService,
    private val repaymentService: RepaymentService
) {
    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun getLoans(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LoanStatus?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<LoanResponse>>> {
        val (loans, pagination) = loanService.getLoans(user.tenantId, search, status, pageable)
        return ResponseEntity.ok(ApiResponse(data = loans, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun getLoan(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.getLoan(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun createLoan(
        @Valid @RequestBody request: CreateLoanRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.createLoan(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = loan, message = "Loan agreement created", status = 201))
    }

    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun activateLoan(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.activateLoan(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan activated and repayment schedule generated", status = 200))
    }

    @GetMapping("/{id}/repayments")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun getRepaymentSchedule(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<RepaymentResponse>>> {
        val schedule = repaymentService.getSchedule(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = schedule, message = "Success", status = 200))
    }
}
