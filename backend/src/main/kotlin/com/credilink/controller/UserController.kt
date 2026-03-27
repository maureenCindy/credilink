package com.credilink.controller

import com.credilink.dto.request.AcceptInviteRequest
import com.credilink.dto.request.InviteUserRequest
import com.credilink.dto.request.Setup2faResponse
import com.credilink.dto.request.UpdateProfileRequest
import com.credilink.dto.request.Verify2faRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.UserPermissionsResponse
import com.credilink.dto.response.UserResponse
import com.credilink.service.StaffPermissionService
import com.credilink.exception.BadRequestException
import com.credilink.exception.UnauthorizedException
import com.credilink.repository.UserRepository
import com.credilink.security.CustomUserDetails
import com.credilink.service.TotpService
import com.credilink.service.UserService
import jakarta.servlet.http.Cookie
import jakarta.servlet.http.HttpServletResponse
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.web.bind.annotation.*

@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)
@RestController
@RequestMapping("/api/v1/users")
class UserController(
    private val userService: UserService,
    private val totpService: TotpService,
    private val userRepository: UserRepository,
    private val staffPermissionService: StaffPermissionService
) {
    @GetMapping("/me/permissions")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getMyPermissions(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserPermissionsResponse>> {
        val permissions = staffPermissionService.getUserPermissions(user.id, user.tenantId, user.role)
        return ResponseEntity.ok(ApiResponse(data = permissions, message = "Success", status = 200))
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getUsers(
        @AuthenticationPrincipal user: CustomUserDetails,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<UserResponse>>> {
        val (users, pagination) = userService.getUsers(user.tenantId, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = users, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getUser(
        @PathVariable id: java.util.UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.getUser(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Success", status = 200))
    }

    @PostMapping("/invite")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun inviteUser(
        @Valid @RequestBody request: InviteUserRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.inviteUser(user.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = result, message = "Invitation sent", status = 201)
        )
    }

    @PostMapping("/accept-invite")
    fun acceptInvite(
        @Valid @RequestBody request: AcceptInviteRequest,
        response: HttpServletResponse
    ): ResponseEntity<ApiResponse<AuthResponse>> {
        val result = userService.acceptInvite(request)
        addRefreshTokenCookie(response, result.refreshToken)
        val responseBody = result.copy(refreshToken = "")
        return ResponseEntity.ok(ApiResponse(data = responseBody, message = "Account activated", status = 200))
    }

    @GetMapping("/me")
    fun getCurrentUser(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.getCurrentUser(user.id)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Success", status = 200))
    }

    @PatchMapping("/remove-from-group")
    @PreAuthorize("hasRole('OWNER')")
    fun removeFromGroup(
        @RequestBody body: Map<String, List<String>>,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Map<String, Int>>> {
        val userIds = (body["userIds"] ?: emptyList()).map { java.util.UUID.fromString(it) }
        if (userIds.isEmpty()) throw BadRequestException("No user IDs provided")
        val count = userService.removeFromGroup(userIds, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = mapOf("removed" to count), message = "$count user(s) removed from group", status = 200))
    }

    @PatchMapping("/{id}/disable")
    @PreAuthorize("hasRole('OWNER')")
    fun disableUser(
        @PathVariable id: java.util.UUID,
        @RequestBody(required = false) body: Map<String, String>?,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val reason = body?.get("reason")
        val result = userService.disableUser(id, user.tenantId, user.id, reason)
        return ResponseEntity.ok(ApiResponse(data = result, message = "User disabled", status = 200))
    }

    @PatchMapping("/{id}/enable")
    @PreAuthorize("hasRole('OWNER')")
    fun enableUser(
        @PathVariable id: java.util.UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.enableUser(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = result, message = "User enabled", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('OWNER')")
    fun deleteUser(
        @PathVariable id: java.util.UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        userService.deleteUser(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "User deleted", status = 200))
    }

    @PatchMapping("/me")
    fun updateProfile(
        @AuthenticationPrincipal user: CustomUserDetails,
        @Valid @RequestBody request: UpdateProfileRequest
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.updateProfile(user.id, request.phone)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Profile updated", status = 200))
    }

    @PostMapping("/2fa/setup")
    fun setup2fa(
        @AuthenticationPrincipal userDetails: CustomUserDetails
    ): ResponseEntity<ApiResponse<Setup2faResponse>> {
        val user = userRepository.findById(userDetails.id)
            .orElseThrow { UnauthorizedException("User not found") }

        if (user.is2faEnabled) {
            throw BadRequestException("Two-factor authentication is already enabled")
        }

        val secret = totpService.generateSecret()
        val qrCodeUri = totpService.generateQrCodeUri(secret, user.email!!)

        // Store secret temporarily — it will be persisted on verification
        user.totpSecret = secret
        userRepository.save(user)

        return ResponseEntity.ok(
            ApiResponse(
                data = Setup2faResponse(secret = secret, qrCodeUri = qrCodeUri),
                message = "2FA setup initiated",
                status = 200
            )
        )
    }

    @PostMapping("/2fa/verify")
    fun verify2fa(
        @AuthenticationPrincipal userDetails: CustomUserDetails,
        @Valid @RequestBody request: Verify2faRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val user = userRepository.findById(userDetails.id)
            .orElseThrow { UnauthorizedException("User not found") }

        if (user.totpSecret == null) {
            throw BadRequestException("2FA setup has not been initiated. Call /2fa/setup first.")
        }

        if (!totpService.verifyCode(user.totpSecret!!, request.code)) {
            throw BadRequestException("Invalid verification code")
        }

        user.is2faEnabled = true
        userRepository.save(user)

        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Two-factor authentication enabled successfully", status = 200)
        )
    }

    @PostMapping("/2fa/disable")
    fun disable2fa(
        @AuthenticationPrincipal userDetails: CustomUserDetails,
        @Valid @RequestBody request: Verify2faRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val user = userRepository.findById(userDetails.id)
            .orElseThrow { UnauthorizedException("User not found") }

        if (!user.is2faEnabled || user.totpSecret == null) {
            throw BadRequestException("Two-factor authentication is not enabled")
        }

        if (!totpService.verifyCode(user.totpSecret!!, request.code)) {
            throw BadRequestException("Invalid verification code")
        }

        user.is2faEnabled = false
        user.totpSecret = null
        userRepository.save(user)

        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Two-factor authentication disabled successfully", status = 200)
        )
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
