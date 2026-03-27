package com.credilink.controller

import com.credilink.dto.response.AdminDashboardResponse
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.CalendarResponse
import com.credilink.dto.response.LoanOfficerDashboardResponse
import com.credilink.dto.response.StaffDashboardResponse
import com.credilink.iam.AuthContext
import com.credilink.service.DashboardService
import com.credilink.service.StaffPermissionService
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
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
    private fun shaperFor(auth: AuthContext) =
        staffPermissionService.getResponseShaper(auth.userId, auth.tenantId, auth.role)

    @GetMapping("/admin")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getAdminDashboard(): ResponseEntity<ApiResponse<AdminDashboardResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "analytics", "View")
        val dashboard = dashboardService.getAdminDashboard(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }

    @GetMapping("/loan-officer")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoanOfficerDashboard(): ResponseEntity<ApiResponse<LoanOfficerDashboardResponse>> {
        val auth = AuthContext.current()
        val dashboard = dashboardService.getLoanOfficerDashboard(auth.tenantId, auth.userId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }

    @GetMapping("/calendar")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getCalendarEvents(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) start: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) end: LocalDate
    ): ResponseEntity<ApiResponse<CalendarResponse>> {
        val auth = AuthContext.current()
        val groupIds = staffPermissionService.getUserGroupIds(auth.userId)
        val calendar = dashboardService.getCalendarEvents(
            tenantId = auth.tenantId,
            role = auth.role,
            userId = auth.userId,
            userGroupIds = groupIds,
            start = start,
            end = end
        )
        return ResponseEntity.ok(ApiResponse(data = calendar, message = "Success", status = 200))
    }

    @GetMapping("/staff")
    @PreAuthorize("hasAnyRole('STAFF')")
    fun getStaffDashboard(): ResponseEntity<ApiResponse<StaffDashboardResponse>> {
        val auth = AuthContext.current()
        val permissions = staffPermissionService.getUserPermissions(auth.userId, auth.tenantId, auth.role)
        val enabledEntities = permissions.featureAccess
            .filter { it.value.enabled }
            .keys
        val groupIds = staffPermissionService.getUserGroupIds(auth.userId)
        val dashboard = dashboardService.getStaffDashboard(
            tenantId = auth.tenantId,
            userId = auth.userId,
            userGroupIds = groupIds,
            enabledEntities = enabledEntities,
            masker = shaperFor(auth)
        )
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }
}
