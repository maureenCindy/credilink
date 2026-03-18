package com.credilink.controller

import com.credilink.dto.request.SaveEmailConfigRequest
import com.credilink.dto.request.SaveSmsConfigRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.EmailConfigResponse
import com.credilink.dto.response.SmsConfigResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.CommsConfigService
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/comms")
@PreAuthorize("hasRole('OWNER')")
class CommsConfigController(
    private val commsConfigService: CommsConfigService
) {

    // ── Email Config ──

    @GetMapping("/email")
    fun getEmailConfig(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<EmailConfigResponse?>> {
        val config = commsConfigService.getEmailConfig(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = config, message = "OK", status = 200))
    }

    @PutMapping("/email")
    fun saveEmailConfig(
        @AuthenticationPrincipal user: CustomUserDetails,
        @Valid @RequestBody request: SaveEmailConfigRequest
    ): ResponseEntity<ApiResponse<EmailConfigResponse>> {
        val config = commsConfigService.saveEmailConfig(user.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = config, message = "Email configuration saved", status = 200))
    }

    @PostMapping("/email/test")
    fun testEmailConfig(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Boolean>> {
        val success = commsConfigService.testEmailConfig(user.tenantId, user.username)
        val msg = if (success) "Test email sent successfully" else "Email configuration test failed"
        return ResponseEntity.ok(ApiResponse(data = success, message = msg, status = 200))
    }

    @DeleteMapping("/email")
    fun deleteEmailConfig(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing?>> {
        commsConfigService.deleteEmailConfig(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Email configuration removed", status = 200))
    }

    // ── SMS Config ──

    @GetMapping("/sms")
    fun getSmsConfig(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<SmsConfigResponse?>> {
        val config = commsConfigService.getSmsConfig(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = config, message = "OK", status = 200))
    }

    @PutMapping("/sms")
    fun saveSmsConfig(
        @AuthenticationPrincipal user: CustomUserDetails,
        @Valid @RequestBody request: SaveSmsConfigRequest
    ): ResponseEntity<ApiResponse<SmsConfigResponse>> {
        val config = commsConfigService.saveSmsConfig(user.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = config, message = "SMS configuration saved", status = 200))
    }

    @PostMapping("/sms/test")
    fun testSmsConfig(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam phone: String
    ): ResponseEntity<ApiResponse<Boolean>> {
        val success = commsConfigService.testSmsConfig(user.tenantId, phone)
        val msg = if (success) "Test SMS sent successfully" else "SMS configuration test failed"
        return ResponseEntity.ok(ApiResponse(data = success, message = msg, status = 200))
    }

    @DeleteMapping("/sms")
    fun deleteSmsConfig(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing?>> {
        commsConfigService.deleteSmsConfig(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "SMS configuration removed", status = 200))
    }
}
