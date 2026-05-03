package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.LifecycleStageResponse
import com.credilink.service.LifecycleStageService
import com.credilink.service.UpdateStageRequest
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/lifecycle-stages")
class LifecycleStageController(
    private val lifecycleStageService: LifecycleStageService
) {

    @GetMapping
    fun getStages(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<List<LifecycleStageResponse>>> {
        val auth = AuthContext.current()
        val stages = lifecycleStageService.getStages(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = stages, message = "Success", status = 200))
    }

    @PatchMapping("/{stage}")
    fun updateStage(
        @PathVariable portfolioId: UUID,
        @PathVariable stage: String,
        @RequestBody request: UpdateStageRequest
    ): ResponseEntity<ApiResponse<LifecycleStageResponse>> {
        val auth = AuthContext.current()
        val updated = lifecycleStageService.updateStage(portfolioId, stage, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = updated, message = "Stage updated", status = 200))
    }
}
