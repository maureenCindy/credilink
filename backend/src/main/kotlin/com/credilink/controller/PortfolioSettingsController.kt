package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.PortfolioSettingsService
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

data class BrandingRequest(
    @field:Size(max = 20) val brandColor: String? = null,
    @field:Size(max = 500) val logoUrl: String? = null
)

data class AgreementRequest(
    @field:NotBlank val agreementMode: String,
    val templatePath: String? = null
)

// Role endpoints moved to PortfolioRoleController

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/setup")
class PortfolioSettingsController(
    private val settingsService: PortfolioSettingsService
) {

    @PostMapping("/branding")
    fun updateBranding(
        @PathVariable portfolioId: UUID,
        @Valid @RequestBody request: BrandingRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        settingsService.updateBranding(portfolioId, auth.tenantId, request.brandColor, request.logoUrl)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Branding updated", status = 200))
    }

    @PostMapping("/agreement")
    fun updateAgreement(
        @PathVariable portfolioId: UUID,
        @Valid @RequestBody request: AgreementRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        settingsService.updateAgreement(portfolioId, auth.tenantId, request.agreementMode, request.templatePath)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Agreement config updated", status = 200))
    }
}
