package com.credilink.controller

import com.credilink.dto.response.AdminDashboardResponse
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.CalendarResponse
import com.credilink.dto.response.LoanOfficerDashboardResponse
import com.credilink.dto.response.StaffDashboardResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.DashboardService
import com.credilink.service.StaffPermissionService
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate

@RestController
@RequestMapping("/api/v1/dashboard")
class DashboardController(
    private val dashboardService: DashboardService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun shaperFor(user: CustomUserDetails) =
        staffPermissionService.getResponseShaper(user.id, user.tenantId, user.role)

    @GetMapping("/admin")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getAdminDashboard(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<AdminDashboardResponse>> {
        staffPermissionService.requireAccess(user, "analytics", "View")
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

    @GetMapping("/calendar")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getCalendarEvents(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) start: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) end: LocalDate
    ): ResponseEntity<ApiResponse<CalendarResponse>> {
        val groupIds = staffPermissionService.getUserGroupIds(user.id)
        val calendar = dashboardService.getCalendarEvents(
            tenantId = user.tenantId,
            role = user.role,
            userId = user.id,
            userGroupIds = groupIds,
            start = start,
            end = end
        )
        return ResponseEntity.ok(ApiResponse(data = calendar, message = "Success", status = 200))
    }

    @GetMapping("/staff")
    @PreAuthorize("hasAnyRole('STAFF')")
    fun getStaffDashboard(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<StaffDashboardResponse>> {
        val permissions = staffPermissionService.getUserPermissions(user.id, user.tenantId, user.role)
        val enabledEntities = permissions.featureAccess
            .filter { it.value.enabled }
            .keys
        val groupIds = staffPermissionService.getUserGroupIds(user.id)
        val dashboard = dashboardService.getStaffDashboard(
            tenantId = user.tenantId,
            userId = user.id,
            userGroupIds = groupIds,
            enabledEntities = enabledEntities,
            masker = shaperFor(user)
        )
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }
}
