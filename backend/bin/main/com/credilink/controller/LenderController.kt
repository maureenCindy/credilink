package com.credilink.controller

import com.credilink.dto.request.BatchDeleteRequest
import com.credilink.dto.request.BatchUpdateStatusRequest
import com.credilink.dto.request.CreateLenderRequest
import com.credilink.dto.request.UpdateLenderRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.enums.LenderStatus
import com.credilink.iam.AuthContext
import com.credilink.service.LenderService
import com.credilink.service.StaffPermissionService
import dev.mpofusindie.iam.security.FieldFiltered
import dev.mpofusindie.iam.security.RequiresPermission
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/lenders")
class LenderController(
    private val lenderService: LenderService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun shaperFor(auth: AuthContext) =
        staffPermissionService.getResponseShaper(auth.userId, auth.tenantId, auth.role)

    @GetMapping("/status-counts")
    @RequiresPermission(resource = "lenders", action = "read")
    fun getStatusCounts(): ResponseEntity<ApiResponse<Map<String, Long>>> {
        val auth = AuthContext.current()
        val counts = lenderService.getStatusCounts(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = counts, message = "Success", status = 200))
    }

    @GetMapping
    @RequiresPermission(resource = "lenders", action = "read")
    @FieldFiltered(resource = "lenders")
    fun getLenders(
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LenderStatus?,
        @PageableDefault(size = 20) pageable: Pageable,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: java.util.UUID?
    ): ResponseEntity<ApiResponse<List<LenderResponse>>> {
        val auth = AuthContext.current()
        val (lenders, pagination) = lenderService.getLenders(auth.tenantId, search, status, pageable, shaperFor(auth), portfolioId)
        return ResponseEntity.ok(ApiResponse(data = lenders, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/{id}")
    @RequiresPermission(resource = "lenders", action = "read")
    @FieldFiltered(resource = "lenders")
    fun getLender(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        val auth = AuthContext.current()
        val lender = lenderService.getLender(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = lender, message = "Success", status = 200))
    }

    @PostMapping
    @RequiresPermission(resource = "lenders", action = "create")
    fun createLender(
        @Valid @RequestBody request: CreateLenderRequest,
        @RequestHeader("X-Portfolio-Id") portfolioId: java.util.UUID
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        val auth = AuthContext.current()
        val lender = lenderService.createLender(auth.tenantId, request, auth.userId, portfolioId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = lender, message = "Lender onboarded successfully", status = 201))
    }

    @PutMapping("/{id}")
    @RequiresPermission(resource = "lenders", action = "update")
    fun updateLender(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateLenderRequest
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        val auth = AuthContext.current()
        val lender = lenderService.updateLender(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = lender, message = "Lender updated successfully", status = 200))
    }

    @PatchMapping("/batch/status")
    @RequiresPermission(resource = "lenders", action = "update")
    fun batchUpdateStatus(
        @Valid @RequestBody request: BatchUpdateStatusRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val count = lenderService.batchUpdateStatus(auth.tenantId, request.ids, request.status, request.remarks, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count lender(s) status updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @RequiresPermission(resource = "lenders", action = "delete")
    fun deleteLender(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        lenderService.deleteLender(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Lender deleted", status = 200))
    }

    @DeleteMapping("/batch")
    @RequiresPermission(resource = "lenders", action = "delete")
    fun batchDeleteLenders(
        @Valid @RequestBody request: BatchDeleteRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val count = lenderService.batchDeleteLenders(auth.tenantId, request.ids, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count lender(s) deleted", status = 200))
    }

    @GetMapping("/{id}/loans")
    @RequiresPermission(resource = "loans", action = "read")
    fun getLenderLoans(
        @PathVariable id: UUID,
        @PageableDefault(size = 10, sort = ["createdAt"], direction = org.springframework.data.domain.Sort.Direction.DESC) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<LenderLoanSummaryResponse>>> {
        val auth = AuthContext.current()
        val (loans, pagination) = lenderService.getLenderLoans(id, auth.tenantId, pageable)
        return ResponseEntity.ok(ApiResponse(data = loans, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/{id}/next-of-kin")
    @RequiresPermission(resource = "lenders", action = "read")
    fun getNextOfKin(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<NextOfKinResponse?>> {
        val auth = AuthContext.current()
        val nok = lenderService.getNextOfKinOrNull(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Success", status = 200))
    }

    @PutMapping("/{id}/next-of-kin")
    @RequiresPermission(resource = "lenders", action = "update")
    fun updateNextOfKin(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateNextOfKinRequest
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        val auth = AuthContext.current()
        val nok = lenderService.updateNextOfKin(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Next of kin updated", status = 200))
    }
}
