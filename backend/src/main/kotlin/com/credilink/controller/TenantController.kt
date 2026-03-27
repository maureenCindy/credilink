package com.credilink.controller

import com.credilink.dto.request.SignupRequest
import com.credilink.dto.request.UpdateTenantRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.PlanUsageResponse
import com.credilink.dto.response.TenantResponse
import com.credilink.iam.AuthContext
import com.credilink.service.AgreementTemplateService
import com.credilink.service.TagAnalysisResult
import com.credilink.service.TenantService
import jakarta.servlet.http.Cookie
import jakarta.servlet.http.HttpServletResponse
import jakarta.validation.Valid
import org.springframework.core.io.Resource
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile

@RestController
@RequestMapping("/api/v1/tenants")
class TenantController(
    private val tenantService: TenantService,
    private val agreementTemplateService: AgreementTemplateService,
) {
    @PostMapping("/signup")
    fun signup(
        @Valid @RequestBody request: SignupRequest,
        response: HttpServletResponse
    ): ResponseEntity<ApiResponse<AuthResponse>> {
        val result = tenantService.signup(request)
        addRefreshTokenCookie(response, result.refreshToken)
        val responseBody = result.copy(refreshToken = "")
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = responseBody, message = "Organization registered successfully", status = 201)
        )
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getCurrentTenant(): ResponseEntity<ApiResponse<TenantResponse>> {
        val auth = AuthContext.current()
        val tenant = tenantService.getTenant(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = tenant, message = "Success", status = 200))
    }

    @PatchMapping("/me")
    @PreAuthorize("hasRole('OWNER')")
    fun updateTenant(
        @Valid @RequestBody request: UpdateTenantRequest
    ): ResponseEntity<ApiResponse<TenantResponse>> {
        val auth = AuthContext.current()
        val tenant = tenantService.updateTenant(auth.tenantId, auth.userId, request)
        return ResponseEntity.ok(ApiResponse(data = tenant, message = "Workspace updated", status = 200))
    }

    @PostMapping("/me/agreement-template")
    @PreAuthorize("hasRole('OWNER')")
    fun uploadAgreementTemplate(
        @RequestParam("file") file: MultipartFile,
    ): ResponseEntity<ApiResponse<TagAnalysisResult>> {
        val auth = AuthContext.current()
        val result = agreementTemplateService.uploadTemplate(auth.tenantId, auth.userId, file)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Template uploaded", status = 200))
    }

    @GetMapping("/me/agreement-template")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun downloadAgreementTemplate(): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        val (resource, fileName) = agreementTemplateService.getTemplateFile(auth.tenantId)
        val contentType = if (fileName.endsWith(".pdf")) "application/pdf"
            else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"$fileName\"")
            .body(resource)
    }

    @GetMapping("/me/usage")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getUsage(): ResponseEntity<ApiResponse<PlanUsageResponse>> {
        val auth = AuthContext.current()
        val usage = tenantService.getUsage(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = usage, message = "Success", status = 200))
    }

    private fun addRefreshTokenCookie(response: HttpServletResponse, refreshToken: String) {
        val cookie = Cookie("refresh_token", refreshToken).apply {
            isHttpOnly = true
            secure = false // Set to true in production with HTTPS
            path = "/api/v1/auth"
            maxAge = 7 * 24 * 60 * 60 // 7 days
            setAttribute("SameSite", "Lax")
        }
        response.addCookie(cookie)
    }
}
