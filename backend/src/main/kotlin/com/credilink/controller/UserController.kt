package com.credilink.controller

import com.credilink.dto.request.AcceptInviteRequest
import com.credilink.dto.request.InviteUserRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.UserResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.UserService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/users")
class UserController(
    private val userService: UserService
) {
    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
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
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    fun getUser(
        @PathVariable id: java.util.UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.getUser(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Success", status = 200))
    }

    @PostMapping("/invite")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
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
    fun acceptInvite(@Valid @RequestBody request: AcceptInviteRequest): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.acceptInvite(request)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Account activated", status = 200))
    }

    @GetMapping("/me")
    fun getCurrentUser(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UserResponse>> {
        val result = userService.getCurrentUser(user.id)
        return ResponseEntity.ok(ApiResponse(data = result, message = "Success", status = 200))
    }
}
