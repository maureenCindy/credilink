package com.credilink.dto.request

import com.credilink.enums.Role
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size

data class InviteUserRequest(
    @field:NotBlank(message = "Email is required")
    @field:Email(message = "Invalid email format")
    @field:Size(max = 320, message = "Email must be at most 320 characters")
    val email: String,

    @field:NotBlank(message = "First name is required")
    @field:Size(max = 255, message = "First name must be at most 255 characters")
    val firstName: String,

    @field:NotBlank(message = "Last name is required")
    @field:Size(max = 255, message = "Last name must be at most 255 characters")
    val lastName: String,

    @field:NotNull(message = "Role is required")
    val role: Role,

    val staffGroupId: java.util.UUID? = null
)
