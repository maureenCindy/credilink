package com.credilink.controller

import com.credilink.dto.request.ForgotPasswordRequest
import com.credilink.dto.request.LoginRequest
import com.credilink.dto.request.RefreshTokenRequest
import com.credilink.dto.request.ResetPasswordRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuthResponse
import com.credilink.service.AuthService
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/auth")
class AuthController(
    private val authService: AuthService
) {
    @PostMapping("/login")
    fun login(@Valid @RequestBody request: LoginRequest): ResponseEntity<ApiResponse<AuthResponse>> {
        val result = authService.login(request)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Login successful", status = 200))
    }

    @PostMapping("/refresh")
    fun refresh(@Valid @RequestBody request: RefreshTokenRequest): ResponseEntity<ApiResponse<AuthResponse>> {
        val result = authService.refresh(request.refreshToken)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Token refreshed", status = 200))
    }

    @PostMapping("/logout")
    fun logout(): ResponseEntity<ApiResponse<Nothing>> {
        // JWT is stateless; client should discard tokens
        return ResponseEntity.ok(ApiResponse(data = null, message = "Logged out successfully", status = 200))
    }

    @PostMapping("/forgot-password")
    fun forgotPassword(@Valid @RequestBody request: ForgotPasswordRequest): ResponseEntity<ApiResponse<Nothing>> {
        authService.forgotPassword(request)
        return ResponseEntity.ok(ApiResponse(data = null, message = "If an account with that email exists, a reset link has been sent.", status = 200))
    }

    @PostMapping("/reset-password")
    fun resetPassword(@Valid @RequestBody request: ResetPasswordRequest): ResponseEntity<ApiResponse<Nothing>> {
        authService.resetPassword(request)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Password has been reset successfully.", status = 200))
    }
}
