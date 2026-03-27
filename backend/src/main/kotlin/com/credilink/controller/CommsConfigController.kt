package com.credilink.controller

import com.credilink.dto.request.SaveEmailConfigRequest
import com.credilink.dto.request.SaveSmsConfigRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.EmailConfigResponse
import com.credilink.dto.response.SmsConfigResponse
import com.credilink.iam.AuthContext
import com.credilink.service.CommsConfigService
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/comms")
@PreAuthorize("hasRole('OWNER')")
class CommsConfigController(
    private val commsConfigService: CommsConfigService
) {

    // ── Email Config ──

    @GetMapping("/email")
    fun getEmailConfig(): ResponseEntity<ApiResponse<EmailConfigResponse?>> {
        val auth = AuthContext.current()
        val config = commsConfigService.getEmailConfig(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = config, message = "OK", status = 200))
    }

    @PutMapping("/email")
    fun saveEmailConfig(
        @Valid @RequestBody request: SaveEmailConfigRequest
    ): ResponseEntity<ApiResponse<EmailConfigResponse>> {
        val auth = AuthContext.current()
        val config = commsConfigService.saveEmailConfig(auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = config, message = "Email configuration saved", status = 200))
    }

    @PostMapping("/email/test")
    fun testEmailConfig(): ResponseEntity<ApiResponse<Boolean>> {
        val auth = AuthContext.current()
        val success = commsConfigService.testEmailConfig(auth.tenantId, auth.email)
        val msg = if (success) "Test email sent successfully" else "Email configuration test failed"
        return ResponseEntity.ok(ApiResponse(data = success, message = msg, status = 200))
    }

    @DeleteMapping("/email")
    fun deleteEmailConfig(): ResponseEntity<ApiResponse<Nothing?>> {
        val auth = AuthContext.current()
        commsConfigService.deleteEmailConfig(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Email configuration removed", status = 200))
    }

    // ── SMS Config ──

    @GetMapping("/sms")
    fun getSmsConfig(): ResponseEntity<ApiResponse<SmsConfigResponse?>> {
        val auth = AuthContext.current()
        val config = commsConfigService.getSmsConfig(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = config, message = "OK", status = 200))
    }

    @PutMapping("/sms")
    fun saveSmsConfig(
        @Valid @RequestBody request: SaveSmsConfigRequest
    ): ResponseEntity<ApiResponse<SmsConfigResponse>> {
        val auth = AuthContext.current()
        val config = commsConfigService.saveSmsConfig(auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = config, message = "SMS configuration saved", status = 200))
    }

    @PostMapping("/sms/test")
    fun testSmsConfig(
        @RequestParam phone: String
    ): ResponseEntity<ApiResponse<Boolean>> {
        val auth = AuthContext.current()
        val success = commsConfigService.testSmsConfig(auth.tenantId, phone)
        val msg = if (success) "Test SMS sent successfully" else "SMS configuration test failed"
        return ResponseEntity.ok(ApiResponse(data = success, message = msg, status = 200))
    }

    @DeleteMapping("/sms")
    fun deleteSmsConfig(): ResponseEntity<ApiResponse<Nothing?>> {
        val auth = AuthContext.current()
        commsConfigService.deleteSmsConfig(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "SMS configuration removed", status = 200))
    }
}
