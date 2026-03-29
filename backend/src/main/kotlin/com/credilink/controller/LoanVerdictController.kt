package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.exception.ResourceNotFoundException
import com.credilink.iam.AuthContext
import com.credilink.repository.PortfolioRepository
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.math.BigDecimal
import java.util.UUID

data class VerdictThresholdsResponse(
    val greenMaxRate: Double,
    val greenMaxTenor: Int,
    val amberMaxRate: Double,
    val amberMaxTenor: Int
)

data class UpdateVerdictThresholdsRequest(
    val greenMaxRate: Double? = null,
    val greenMaxTenor: Int? = null,
    val amberMaxRate: Double? = null,
    val amberMaxTenor: Int? = null
)

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/verdict-thresholds")
class LoanVerdictController(
    private val portfolioRepository: PortfolioRepository
) {

    @GetMapping
    fun getThresholds(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<VerdictThresholdsResponse>> {
        val auth = AuthContext.current()
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, auth.tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        return ResponseEntity.ok(ApiResponse(
            data = VerdictThresholdsResponse(
                greenMaxRate = portfolio.verdictGreenMaxRate.toDouble(),
                greenMaxTenor = portfolio.verdictGreenMaxTenor,
                amberMaxRate = portfolio.verdictAmberMaxRate.toDouble(),
                amberMaxTenor = portfolio.verdictAmberMaxTenor
            ),
            message = "Success",
            status = 200
        ))
    }

    @PatchMapping
    fun updateThresholds(
        @PathVariable portfolioId: UUID,
        @RequestBody request: UpdateVerdictThresholdsRequest
    ): ResponseEntity<ApiResponse<VerdictThresholdsResponse>> {
        val auth = AuthContext.current()
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, auth.tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        request.greenMaxRate?.let { portfolio.verdictGreenMaxRate = BigDecimal.valueOf(it) }
        request.greenMaxTenor?.let { portfolio.verdictGreenMaxTenor = it }
        request.amberMaxRate?.let { portfolio.verdictAmberMaxRate = BigDecimal.valueOf(it) }
        request.amberMaxTenor?.let { portfolio.verdictAmberMaxTenor = it }
        portfolioRepository.save(portfolio)

        return ResponseEntity.ok(ApiResponse(
            data = VerdictThresholdsResponse(
                greenMaxRate = portfolio.verdictGreenMaxRate.toDouble(),
                greenMaxTenor = portfolio.verdictGreenMaxTenor,
                amberMaxRate = portfolio.verdictAmberMaxRate.toDouble(),
                amberMaxTenor = portfolio.verdictAmberMaxTenor
            ),
            message = "Thresholds updated",
            status = 200
        ))
    }
}
