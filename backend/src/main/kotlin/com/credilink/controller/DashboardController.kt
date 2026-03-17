package com.credilink.controller

import com.credilink.dto.response.AdminDashboardResponse
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.LoanOfficerDashboardResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.DashboardService
import com.credilink.service.StaffPermissionService
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/v1/dashboard")
class DashboardController(
    private val dashboardService: DashboardService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun shaperFor(user: CustomUserDetails) =
        staffPermissionService.getResponseShaper(user.id, user.tenantId, user.role)

    @GetMapping("/admin")
    @PreAuthorize("hasAnyRole('OWNER')")
    fun getAdminDashboard(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<AdminDashboardResponse>> {
        val dashboard = dashboardService.getAdminDashboard(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }

    @GetMapping("/loan-officer")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoanOfficerDashboard(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanOfficerDashboardResponse>> {
        val dashboard = dashboardService.getLoanOfficerDashboard(user.tenantId, user.id, shaperFor(user))
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }
}
