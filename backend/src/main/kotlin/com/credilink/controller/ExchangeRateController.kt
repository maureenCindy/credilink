package com.credilink.controller

import com.credilink.dto.request.CreateExchangeRateRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.CurrencyLimitResponse
import com.credilink.dto.response.ExchangeRateResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.ExchangeRateService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/exchange-rates")
class ExchangeRateController(
    private val exchangeRateService: ExchangeRateService
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'FINANCE')")
    fun getRates(
        @AuthenticationPrincipal user: CustomUserDetails,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<ExchangeRateResponse>>> {
        val (rates, pagination) = exchangeRateService.getRates(user.tenantId, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = rates, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/latest")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'FINANCE', 'LOAN_OFFICER')")
    fun getLatestRate(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam from: String,
        @RequestParam to: String
    ): ResponseEntity<ApiResponse<ExchangeRateResponse>> {
        val rate = exchangeRateService.getLatestRate(user.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = rate, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'FINANCE')")
    fun createRate(
        @Valid @RequestBody request: CreateExchangeRateRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<ExchangeRateResponse>> {
        val rate = exchangeRateService.createRate(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = rate, message = "Exchange rate created", status = 201))
    }

    @GetMapping("/limits")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'FINANCE')")
    fun getCurrencyLimits(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<CurrencyLimitResponse>> {
        val limits = exchangeRateService.getCurrencyLimits(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = limits, message = "Success", status = 200))
    }
}
