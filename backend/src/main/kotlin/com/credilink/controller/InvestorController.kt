package com.credilink.controller

import com.credilink.dto.request.BatchDeleteRequest
import com.credilink.dto.request.BatchUpdateStatusRequest
import com.credilink.dto.request.CreateInvestorRequest
import com.credilink.dto.request.UpdateInvestorRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.enums.InvestorStatus
import com.credilink.security.CustomUserDetails
import com.credilink.service.InvestorService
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
@RequestMapping("/api/v1/investors")
class InvestorController(
    private val investorService: InvestorService
) {
    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun getInvestors(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: InvestorStatus?,
        @RequestParam(required = false) nationality: String?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<InvestorResponse>>> {
        val (investors, pagination) = investorService.getInvestors(user.tenantId, search, status, nationality, pageable)
        return ResponseEntity.ok(ApiResponse(data = investors, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun getInvestor(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<InvestorResponse>> {
        val investor = investorService.getInvestor(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = investor, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun createInvestor(
        @Valid @RequestBody request: CreateInvestorRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<InvestorResponse>> {
        val investor = investorService.createInvestor(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = investor, message = "Investor onboarded successfully", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun updateInvestor(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateInvestorRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<InvestorResponse>> {
        val investor = investorService.updateInvestor(id, user.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = investor, message = "Investor updated successfully", status = 200))
    }

    @PatchMapping("/batch/status")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun batchUpdateStatus(
        @Valid @RequestBody request: BatchUpdateStatusRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        val count = investorService.batchUpdateStatus(user.tenantId, request.ids, request.status, request.remarks, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count investor(s) status updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun deleteInvestor(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        investorService.deleteInvestor(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Investor deleted", status = 200))
    }

    @DeleteMapping("/batch")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun batchDeleteInvestors(
        @Valid @RequestBody request: BatchDeleteRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        val count = investorService.batchDeleteInvestors(user.tenantId, request.ids, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count investor(s) deleted", status = 200))
    }

    @GetMapping("/{id}/next-of-kin")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun getNextOfKin(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        val nok = investorService.getNextOfKin(id)
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Success", status = 200))
    }

    @PutMapping("/{id}/next-of-kin")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'INVESTOR')")
    fun updateNextOfKin(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateNextOfKinRequest
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        val nok = investorService.updateNextOfKin(id, request)
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Next of kin updated", status = 200))
    }
}
