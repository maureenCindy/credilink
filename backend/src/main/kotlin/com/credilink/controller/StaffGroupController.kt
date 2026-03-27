package com.credilink.controller

import com.credilink.dto.request.CreateStaffGroupRequest
import com.credilink.dto.request.UpdateStaffGroupRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.StaffGroupResponse
import com.credilink.iam.AuthContext
import com.credilink.service.StaffGroupService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/staff-groups")
class StaffGroupController(
    private val staffGroupService: StaffGroupService
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER')")
    fun getGroups(): ResponseEntity<ApiResponse<List<StaffGroupResponse>>> {
        val auth = AuthContext.current()
        val groups = staffGroupService.getGroups(auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = groups, message = "Success", status = 200)
        )
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun getGroup(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<StaffGroupResponse>> {
        val auth = AuthContext.current()
        val group = staffGroupService.getGroup(id, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = group, message = "Success", status = 200)
        )
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER')")
    fun createGroup(
        @Valid @RequestBody request: CreateStaffGroupRequest
    ): ResponseEntity<ApiResponse<StaffGroupResponse>> {
        val auth = AuthContext.current()
        val group = staffGroupService.createGroup(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = group, message = "Staff group created", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun updateGroup(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateStaffGroupRequest
    ): ResponseEntity<ApiResponse<StaffGroupResponse>> {
        val auth = AuthContext.current()
        val group = staffGroupService.updateGroup(id, auth.tenantId, request, auth.userId)
        return ResponseEntity.ok(
            ApiResponse(data = group, message = "Staff group updated", status = 200)
        )
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun deleteGroup(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        staffGroupService.deleteGroup(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Staff group deleted", status = 200)
        )
    }
}
