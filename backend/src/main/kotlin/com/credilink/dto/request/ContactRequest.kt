package com.credilink.dto.request

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class ContactRequest(
    @field:NotBlank(message = "Name is required")
    @field:Size(max = 100, message = "Name must be under 100 characters")
    val name: String,

    @field:NotBlank(message = "Email is required")
    @field:Email(message = "Invalid email address")
    val email: String,

    @field:Size(max = 100, message = "Company name must be under 100 characters")
    val company: String? = null,

    @field:NotBlank(message = "Message is required")
    @field:Size(max = 2000, message = "Message must be under 2000 characters")
    val message: String
)
