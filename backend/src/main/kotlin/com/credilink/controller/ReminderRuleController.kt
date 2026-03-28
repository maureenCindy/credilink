package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.*
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/reminders")
class ReminderRuleController(
    private val reminderRuleService: ReminderRuleService
) {

    @GetMapping
    fun getConfig(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<ReminderConfigResponse>> {
        val auth = AuthContext.current()
        val config = reminderRuleService.getConfig(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = config, message = "Success", status = 200))
    }

    @PostMapping("/rules")
    fun createRule(
        @PathVariable portfolioId: UUID,
        @RequestBody request: CreateReminderRuleRequest
    ): ResponseEntity<ApiResponse<ReminderRuleResponse>> {
        val auth = AuthContext.current()
        val rule = reminderRuleService.createRule(portfolioId, auth.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = rule, message = "Rule created", status = 201))
    }

    @PatchMapping("/rules/{ruleId}")
    fun updateRule(
        @PathVariable portfolioId: UUID,
        @PathVariable ruleId: UUID,
        @RequestBody request: UpdateReminderRuleRequest
    ): ResponseEntity<ApiResponse<ReminderRuleResponse>> {
        val auth = AuthContext.current()
        val rule = reminderRuleService.updateRule(portfolioId, ruleId, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = rule, message = "Rule updated", status = 200))
    }

    @DeleteMapping("/rules/{ruleId}")
    fun deleteRule(
        @PathVariable portfolioId: UUID,
        @PathVariable ruleId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        reminderRuleService.deleteRule(portfolioId, ruleId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Rule deleted", status = 200))
    }

    @PatchMapping("/defaults")
    fun updateDefaults(
        @PathVariable portfolioId: UUID,
        @RequestBody request: UpdateReminderDefaultsRequest
    ): ResponseEntity<ApiResponse<ReminderDefaultsResponse>> {
        val auth = AuthContext.current()
        val defaults = reminderRuleService.updateDefaults(portfolioId, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = defaults, message = "Defaults updated", status = 200))
    }
}
