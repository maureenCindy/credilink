package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.entity.User
import com.credilink.repository.UserRepository
import com.credilink.service.OtpService
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

data class OtpRequest(
    @field:NotBlank @field:Email val email: String
)

data class OtpResponse(
    val expiresInSeconds: Int,
    val devOtp: String? = null
)

/**
 * OTP request endpoint — sends a one-time password to the user's email.
 * This is a RepayIntel endpoint (not IAM). The OTP verification happens
 * through IAM's /api/iam/v1/auth/login with provider=otp.
 */
@RestController
@RequestMapping("/api/v1/auth")
class OtpController(
    private val otpService: OtpService,
    private val userRepository: UserRepository
) {

    @PostMapping("/otp/request")
    fun requestOtp(@Valid @RequestBody request: OtpRequest): ResponseEntity<ApiResponse<OtpResponse>> {
        val users = userRepository.findAllByEmail(request.email)
        if (users.isEmpty()) {
            // Don't reveal whether email exists — return success regardless
            return ResponseEntity.ok(
                ApiResponse(data = OtpResponse(expiresInSeconds = 600), message = "If an account exists, a code has been sent", status = 200)
            )
        }

        // Send OTP to the first matching user (multi-tenant: user might exist in multiple tenants)
        val user = users.first()
        val devOtp = otpService.sendOtp(user)

        return ResponseEntity.ok(
            ApiResponse(
                data = OtpResponse(expiresInSeconds = 600, devOtp = devOtp),
                message = "Verification code sent to your email",
                status = 200
            )
        )
    }
}
