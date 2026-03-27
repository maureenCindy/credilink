package com.credilink.controller

import com.credilink.dto.request.GoogleAuthRequest
import com.credilink.dto.request.OtpRequest
import com.credilink.dto.request.OtpVerifyRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.OtpRequestResponse
import com.credilink.service.AuthService
import jakarta.servlet.http.HttpServletResponse
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.web.bind.annotation.*
import jakarta.servlet.http.Cookie
import jakarta.servlet.http.HttpServletRequest

@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)
@RestController
@RequestMapping("/api/v1/auth")
class AuthController(
    private val authService: AuthService,
    @org.springframework.beans.factory.annotation.Value("\${app.frontend-url:http://localhost:5173}") private val frontendUrl: String
) {
    @PostMapping("/otp/request")
    fun requestOtp(@Valid @RequestBody request: OtpRequest): ResponseEntity<ApiResponse<OtpRequestResponse>> {
        val result = authService.requestOtp(request.email)
        val message = when {
            result == null -> "If an account with that email exists, an OTP has been sent."
            result.devOtp != null -> "DEV MODE — Your OTP is: ${result.devOtp}"
            else -> "If an account with that email exists, an OTP has been sent."
        }
        val data = OtpRequestResponse(
            requiresTenantSelection = result?.requiresTenantSelection ?: false,
            tenants = result?.tenants
        )
        return ResponseEntity.ok(ApiResponse(data = data, message = message, status = 200))
    }

    @PostMapping("/otp/verify")
    fun verifyOtp(
        @Valid @RequestBody request: OtpVerifyRequest,
        response: HttpServletResponse
    ): ResponseEntity<ApiResponse<AuthResponse>> {
        val tenantId = request.tenantId?.let { java.util.UUID.fromString(it) }
        val result = authService.verifyOtp(request.email, request.code, tenantId)
        addRefreshTokenCookie(response, result.refreshToken)
        val responseBody = result.copy(refreshToken = "")
        return ResponseEntity.ok(ApiResponse(data = responseBody, message = "Authentication successful", status = 200))
    }

    @PostMapping("/google")
    fun googleAuth(
        @Valid @RequestBody request: GoogleAuthRequest,
        response: HttpServletResponse
    ): ResponseEntity<ApiResponse<AuthResponse>> {
        val result = authService.googleAuth(request.idToken)
        addRefreshTokenCookie(response, result.refreshToken)
        val responseBody = result.copy(refreshToken = "")
        return ResponseEntity.ok(ApiResponse(data = responseBody, message = "Authentication successful", status = 200))
    }

    @PostMapping("/refresh")
    fun refresh(
        request: HttpServletRequest,
        response: HttpServletResponse
    ): ResponseEntity<ApiResponse<AuthResponse>> {
        val refreshToken = extractRefreshTokenFromCookie(request)
            ?: return ResponseEntity.status(401)
                .body(ApiResponse(data = null, message = "No refresh token", status = 401))
        val result = authService.refresh(refreshToken)
        addRefreshTokenCookie(response, result.refreshToken)
        val responseBody = result.copy(refreshToken = "")
        return ResponseEntity.ok(ApiResponse(data = responseBody, message = "Token refreshed", status = 200))
    }

    @PostMapping("/logout")
    fun logout(response: HttpServletResponse): ResponseEntity<ApiResponse<Nothing>> {
        clearRefreshTokenCookie(response)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Logged out successfully", status = 200))
    }

    private val isSecure get() = frontendUrl.startsWith("https")

    private fun addRefreshTokenCookie(response: HttpServletResponse, refreshToken: String) {
        val cookie = Cookie("refresh_token", refreshToken).apply {
            isHttpOnly = true
            secure = isSecure
            path = "/api/v1/auth"
            maxAge = 7 * 24 * 60 * 60 // 7 days
            setAttribute("SameSite", if (isSecure) "None" else "Lax")
        }
        response.addCookie(cookie)
    }

    private fun clearRefreshTokenCookie(response: HttpServletResponse) {
        val cookie = Cookie("refresh_token", "").apply {
            isHttpOnly = true
            secure = isSecure
            path = "/api/v1/auth"
            maxAge = 0
            setAttribute("SameSite", if (isSecure) "None" else "Lax")
        }
        response.addCookie(cookie)
    }

    private fun extractRefreshTokenFromCookie(request: HttpServletRequest): String? {
        return request.cookies?.find { it.name == "refresh_token" }?.value
    }
}
