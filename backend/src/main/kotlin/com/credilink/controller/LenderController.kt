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
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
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
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getStatusCounts(): ResponseEntity<ApiResponse<Map<String, Long>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "lenders", "View List")
        val counts = lenderService.getStatusCounts(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = counts, message = "Success", status = 200))
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLenders(
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LenderStatus?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<LenderResponse>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "View List")
        val (lenders, pagination) = lenderService.getLenders(auth.tenantId, search, status, pageable, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = lenders, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLender(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "View Profile")
        val lender = lenderService.getLender(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = lender, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createLender(
        @Valid @RequestBody request: CreateLenderRequest
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "Create")
        val lender = lenderService.createLender(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = lender, message = "Lender onboarded successfully", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateLender(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateLenderRequest
    ): ResponseEntity<ApiResponse<LenderResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "Edit")
        val lender = lenderService.updateLender(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = lender, message = "Lender updated successfully", status = 200))
    }

    @PatchMapping("/batch/status")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun batchUpdateStatus(
        @Valid @RequestBody request: BatchUpdateStatusRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val count = lenderService.batchUpdateStatus(auth.tenantId, request.ids, request.status, request.remarks, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count lender(s) status updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun deleteLender(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        lenderService.deleteLender(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Lender deleted", status = 200))
    }

    @DeleteMapping("/batch")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun batchDeleteLenders(
        @Valid @RequestBody request: BatchDeleteRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val count = lenderService.batchDeleteLenders(auth.tenantId, request.ids, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "$count lender(s) deleted", status = 200))
    }

    @GetMapping("/{id}/next-of-kin")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getNextOfKin(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "View Profile")
        val nok = lenderService.getNextOfKin(id, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Success", status = 200))
    }

    @PutMapping("/{id}/next-of-kin")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF', 'LENDER')")
    fun updateNextOfKin(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateNextOfKinRequest
    ): ResponseEntity<ApiResponse<NextOfKinResponse>> {
        val auth = AuthContext.current()
        if (auth.role != "LENDER") {
            staffPermissionService.requireAccess(auth,"lenders", "Edit")
        }
        val nok = lenderService.updateNextOfKin(id, request)
        return ResponseEntity.ok(ApiResponse(data = nok, message = "Next of kin updated", status = 200))
    }
}
