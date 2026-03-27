package com.credilink.controller

import com.credilink.dto.request.BatchDeleteRequest
import com.credilink.dto.request.BatchUpdateStatusRequest
import com.credilink.dto.request.CreateLenderRequest
import com.credilink.dto.request.UpdateLenderRequest
import com.credilink.dto.request.UpdateNextOfKinRequest
import com.credilink.dto.response.*
import com.credilink.enums.LenderStatus
import com.credilink.security.CustomUserDetails
import com.credilink.service.LenderService
import com.credilink.service.StaffPermissionService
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
@RequestMapping("/api/v1/lenders")
class LenderController(
    private val lenderService: LenderService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun shaperFor(user: CustomUserDetails) =
        staffPermissionService.getResponseShaper(user.id, user.tenantId, user.role)

    @GetMapping("/status-counts")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getStatusCounts(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Map<String, Long>>> {
        staffPermissionService.requireAccess(user, "lenders", "View List")
        val counts = lenderService.getStatusCounts(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = counts, message = "Success", status = 200))
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLenders(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LenderStatus?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<LenderResponse>>> {
        staffPermissionService.requireAccess(user,"lenders", "View List")
        val (lenders, pagination) = lenderService.getLenders(user.tenantId, search, status, pageable, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = lenders, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLender(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        staffPermissionService.requireAccess(user,"lenders", "View Profile")
        val lender = lenderService.getLender(id, user.tenantId, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = lender, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createLender(
        @Valid @RequestBody request: CreateLenderRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        staffPermissionService.requireAccess(user,"lenders", "Create")
        val lender = lenderService.createLender(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = lender, message = "Lender onboarded successfully", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateLender(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateLenderRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        staffPermissionService.requireAccess(user,"lenders", "Edit")
        val lender = lenderService.updateLender(id, user.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = lender, message = "Lender updated successfully", status = 200))
    }

    @PatchMapping("/batch/status")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun batchUpdateStatus(
        @Valid @RequestBody request: BatchUpdateStatusRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        val count = lenderService.batchUpdateStatus(user.tenantId, request.ids, request.status, request.remarks, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count lender(s) status updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun deleteLender(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        lenderService.deleteLender(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Lender deleted", status = 200))
    }

    @DeleteMapping("/batch")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun batchDeleteLenders(
        @Valid @RequestBody request: BatchDeleteRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        val count = lenderService.batchDeleteLenders(user.tenantId, request.ids, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count lender(s) deleted", status = 200))
    }

    @GetMapping("/{id}/next-of-kin")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getNextOfKin(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        staffPermissionService.requireAccess(user,"lenders", "View Profile")
        val nok = lenderService.getNextOfKin(id, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Success", status = 200))
    }

    @PutMapping("/{id}/next-of-kin")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LENDER')")
    fun updateNextOfKin(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateNextOfKinRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        if (user.role != "LENDER") {
            staffPermissionService.requireAccess(user,"lenders", "Edit")
        }
        val nok = lenderService.updateNextOfKin(id, request)
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Next of kin updated", status = 200))
    }
}
