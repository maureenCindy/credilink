package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.repository.PortfolioRepository
import com.credilink.service.SampleDataService
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

/**
 * Temporary admin endpoint to re-seed sample data.
 * Remove after use or gate behind admin role.
 */
@RestController
@RequestMapping("/api/v1/admin")
class AdminSeedController(
    private val portfolioRepository: PortfolioRepository,
    private val sampleDataService: SampleDataService
) {

    @PostMapping("/reseed-sample")
    fun reseedSample(): ResponseEntity<ApiResponse<String>> {
        val auth = AuthContext.current()
        val portfolio = portfolioRepository.findByTenantIdAndIsSampleTrue(auth.tenantId)
            ?: return ResponseEntity.ok(ApiResponse(data = "No sample portfolio found", message = "Skipped", status = 200))

        sampleDataService.populate(portfolio)
        return ResponseEntity.ok(ApiResponse(data = "Sample data re-seeded", message = "Success", status = 200))
    }
}
