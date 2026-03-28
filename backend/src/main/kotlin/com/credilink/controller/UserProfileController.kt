package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.mapper.toResponse
import com.credilink.repository.UserRepository
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * Minimal user profile endpoint — replaces the deleted UserController.
 * Only provides /users/me for the frontend bootstrap flow.
 */
@RestController
@RequestMapping("/api/v1/users")
class UserProfileController(
    private val userRepository: UserRepository
) {
    @GetMapping("/me")
    fun getMe(): ResponseEntity<ApiResponse<Any>> {
        val auth = AuthContext.current()
        val user = userRepository.findById(auth.userId).orElseThrow()
        return ResponseEntity.ok(ApiResponse(data = user.toResponse(), message = "Success", status = 200))
    }
}
