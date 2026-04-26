package com.credilink.controller

import com.credilink.dto.request.CreateExchangeRateRequest
import com.credilink.dto.request.UpdateExchangeRateRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.CurrencyLimitResponse
import com.credilink.dto.response.ExchangeRateResponse
import com.credilink.iam.AuthContext
import com.credilink.service.ExchangeRateService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/exchange-rates")
class ExchangeRateController(
    private val exchangeRateService: ExchangeRateService
) {

    @GetMapping
    fun getRates(
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<ExchangeRateResponse>>> {
        val auth = AuthContext.current()
        val (rates, pagination) = exchangeRateService.getRates(auth.tenantId, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = rates, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/latest")
    fun getLatestRate(
        @RequestParam from: String,
        @RequestParam to: String
    ): ResponseEntity<ApiResponse<ExchangeRateResponse>> {
        val auth = AuthContext.current()
        val rate = exchangeRateService.getLatestRate(auth.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = rate, message = "Success", status = 200))
    }

    @PostMapping
    fun createRate(
        @Valid @RequestBody request: CreateExchangeRateRequest
    ): ResponseEntity<ApiResponse<ExchangeRateResponse>> {
        val auth = AuthContext.current()
        val rate = exchangeRateService.createRate(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = rate, message = "Exchange rate created", status = 201))
    }

    @PutMapping("/{id}")
    fun updateRate(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateExchangeRateRequest
    ): ResponseEntity<ApiResponse<ExchangeRateResponse>> {
        val auth = AuthContext.current()
        val rate = exchangeRateService.updateRate(id, auth.tenantId, request, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = rate, message = "Exchange rate updated", status = 200))
    }

    @DeleteMapping("/{id}")
    fun deleteRate(@PathVariable id: UUID): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        exchangeRateService.deleteRate(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Exchange rate deleted", status = 200))
    }

    @GetMapping("/limits")
    fun getCurrencyLimits(): ResponseEntity<ApiResponse<CurrencyLimitResponse>> {
        val auth = AuthContext.current()
        val limits = exchangeRateService.getCurrencyLimits(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = limits, message = "Success", status = 200))
    }
}
