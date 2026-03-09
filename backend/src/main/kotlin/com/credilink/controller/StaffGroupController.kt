package com.credilink.controller

import com.credilink.dto.request.CreateStaffGroupRequest
import com.credilink.dto.request.UpdateStaffGroupRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.StaffGroupResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.StaffGroupService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/staff-groups")
class StaffGroupController(
    private val staffGroupService: StaffGroupService
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun getGroups(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<StaffGroupResponse>>> {
        val groups = staffGroupService.getGroups(user.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = groups, message = "Success", status = 200)
        )
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun getGroup(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<StaffGroupResponse>> {
        val group = staffGroupService.getGroup(id, user.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = group, message = "Success", status = 200)
        )
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun createGroup(
        @Valid @RequestBody request: CreateStaffGroupRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<StaffGroupResponse>> {
        val group = staffGroupService.createGroup(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = group, message = "Staff group created", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun updateGroup(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateStaffGroupRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<StaffGroupResponse>> {
        val group = staffGroupService.updateGroup(id, user.tenantId, request, user.id)
        return ResponseEntity.ok(
            ApiResponse(data = group, message = "Staff group updated", status = 200)
        )
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun deleteGroup(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        staffGroupService.deleteGroup(id, user.tenantId, user.id)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Staff group deleted", status = 200)
        )
    }
}
