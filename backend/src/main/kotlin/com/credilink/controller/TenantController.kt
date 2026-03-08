package com.credilink.controller

import com.credilink.dto.request.SignupRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.PlanUsageResponse
import com.credilink.dto.response.TenantResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.TenantService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/tenants")
class TenantController(
    private val tenantService: TenantService
) {
    @PostMapping("/signup")
    fun signup(@Valid @RequestBody request: SignupRequest): ResponseEntity<ApiResponse<AuthResponse>> {
        val result = tenantService.signup(request)
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = result, message = "Organization registered successfully", status = 201)
        )
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun getCurrentTenant(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<TenantResponse>> {
        val tenant = tenantService.getTenant(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = tenant, message = "Success", status = 200))
    }

    @GetMapping("/me/usage")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun getUsage(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PlanUsageResponse>> {
        val usage = tenantService.getUsage(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = usage, message = "Success", status = 200))
    }
}
