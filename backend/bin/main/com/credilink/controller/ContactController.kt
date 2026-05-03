package com.credilink.controller

import com.credilink.dto.request.ContactRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.service.EmailService
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/v1/contact")
class ContactController(
    private val emailService: EmailService
) {

    @PostMapping
    fun submitContactForm(@Valid @RequestBody request: ContactRequest): ResponseEntity<ApiResponse<Nothing>> {
        emailService.sendContactEmail(
            name = request.name,
            email = request.email,
            company = request.company,
            message = request.message
        )
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Message sent successfully", status = 200)
        )
    }
}
