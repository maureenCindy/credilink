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
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate
import java.util.UUID

@RestController
@RequestMapping("/api/v1/dashboard")
class DashboardController(
    private val dashboardService: DashboardService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun shaperFor(auth: AuthContext) =
        staffPermissionService.getResponseShaper(auth.userId, auth.tenantId, auth.role)

    @GetMapping("/admin")
    fun getAdminDashboard(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<AdminDashboardResponse>> {
        val auth = AuthContext.current()
        val dashboard = dashboardService.getAdminDashboard(auth.tenantId, portfolioId)
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }

    @GetMapping("/loan-officer")
    fun getLoanOfficerDashboard(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<LoanOfficerDashboardResponse>> {
        val auth = AuthContext.current()
        val dashboard = dashboardService.getLoanOfficerDashboard(auth.tenantId, auth.userId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }

    @GetMapping("/calendar")
    fun getCalendarEvents(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) start: LocalDate,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) end: LocalDate,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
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
    fun getStaffDashboard(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<StaffDashboardResponse>> {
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
