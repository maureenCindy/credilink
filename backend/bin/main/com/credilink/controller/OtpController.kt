package com.credilink.controller

import com.credilink.dto.request.SignupRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.repository.UserRepository
import com.credilink.service.OtpService
import com.credilink.service.TenantService
import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import org.slf4j.LoggerFactory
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
    val isNewUser: Boolean = false,
    val devOtp: String? = null
)

/**
 * OTP request endpoint — unified login/signup.
 *
 * If the email exists: send OTP (login flow).
 * If the email doesn't exist: auto-create account + portfolio + send OTP (signup flow).
 *
 * The OTP verification happens through IAM's /api/iam/v1/auth/login with provider=otp.
 */
@RestController
@RequestMapping("/api/v1/auth")
class OtpController(
    private val otpService: OtpService,
    private val userRepository: UserRepository,
    private val tenantService: TenantService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @PostMapping("/otp/request")
    fun requestOtp(@Valid @RequestBody request: OtpRequest): ResponseEntity<ApiResponse<OtpResponse>> {
        val existingUsers = userRepository.findAllByEmail(request.email)

        if (existingUsers.isNotEmpty()) {
            // Existing user — send OTP for login
            val user = existingUsers.first()
            val devOtp = otpService.sendOtp(user)
            return ResponseEntity.ok(
                ApiResponse(
                    data = OtpResponse(expiresInSeconds = 600, isNewUser = false, devOtp = devOtp),
                    message = "Verification code sent to your email",
                    status = 200
                )
            )
        }

        // New user — auto-create account, tenant, portfolio, then send OTP
        log.info("Auto-creating account for new user: {}", request.email)
        val nameParts = request.email.substringBefore("@").split(".")
        val firstName = nameParts.getOrElse(0) { "User" }.replaceFirstChar { it.uppercase() }
        val lastName = nameParts.getOrElse(1) { "" }.replaceFirstChar { it.uppercase() }
        val orgName = "$firstName's Workspace"

        tenantService.signup(SignupRequest(
            orgName = orgName,
            email = request.email,
            firstName = firstName,
            lastName = lastName
        ))

        // The signup already sent the OTP — fetch the user to get devOtp
        val newUser = userRepository.findAllByEmail(request.email).first()
        return ResponseEntity.ok(
            ApiResponse(
                data = OtpResponse(expiresInSeconds = 600, isNewUser = true),
                message = "Account created! Verification code sent to your email",
                status = 200
            )
        )
    }
}
