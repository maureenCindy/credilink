package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.*
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/task-rules")
class TaskAutomationController(
    private val taskAutomationService: TaskAutomationService
) {

    @GetMapping
    fun getRules(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<List<TaskRuleResponse>>> {
        val auth = AuthContext.current()
        val rules = taskAutomationService.getRules(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = rules, message = "Success", status = 200))
    }

    @PostMapping
    fun createRule(
        @PathVariable portfolioId: UUID,
        @RequestBody request: CreateTaskRuleRequest
    ): ResponseEntity<ApiResponse<TaskRuleResponse>> {
        val auth = AuthContext.current()
        val rule = taskAutomationService.createRule(portfolioId, auth.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = rule, message = "Rule created", status = 201))
    }

    @PatchMapping("/{ruleId}")
    fun updateRule(
        @PathVariable portfolioId: UUID,
        @PathVariable ruleId: UUID,
        @RequestBody request: UpdateTaskRuleRequest
    ): ResponseEntity<ApiResponse<TaskRuleResponse>> {
        val auth = AuthContext.current()
        val rule = taskAutomationService.updateRule(portfolioId, ruleId, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = rule, message = "Rule updated", status = 200))
    }

    @DeleteMapping("/{ruleId}")
    fun deleteRule(
        @PathVariable portfolioId: UUID,
        @PathVariable ruleId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        taskAutomationService.deleteRule(portfolioId, ruleId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Rule deleted", status = 200))
    }
}
