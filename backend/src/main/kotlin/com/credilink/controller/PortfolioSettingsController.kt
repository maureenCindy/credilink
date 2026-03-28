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

data class CreateRoleRequest(
    @field:NotBlank @field:Size(max = 50) val name: String,
    val description: String? = null,
    val permissions: Map<String, Any> = emptyMap()
)

data class PortfolioRoleResponse(
    val id: UUID,
    val name: String,
    val description: String?,
    val isSystem: Boolean,
    val permissions: Map<String, Any>
)

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}")
class PortfolioSettingsController(
    private val settingsService: PortfolioSettingsService
) {

    @PostMapping("/setup/branding")
    fun updateBranding(
        @PathVariable portfolioId: UUID,
        @Valid @RequestBody request: BrandingRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        settingsService.updateBranding(portfolioId, auth.tenantId, request.brandColor, request.logoUrl)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Branding updated", status = 200))
    }

    @PostMapping("/setup/agreement")
    fun updateAgreement(
        @PathVariable portfolioId: UUID,
        @Valid @RequestBody request: AgreementRequest
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        settingsService.updateAgreement(portfolioId, auth.tenantId, request.agreementMode, request.templatePath)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Agreement config updated", status = 200))
    }

    @GetMapping("/roles")
    fun listRoles(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<List<PortfolioRoleResponse>>> {
        val roles = settingsService.getRoles(portfolioId).map {
            PortfolioRoleResponse(it.id!!, it.name ?: "", it.description, it.isSystem, it.permissions)
        }
        return ResponseEntity.ok(ApiResponse(data = roles, message = "Success", status = 200))
    }

    @PostMapping("/roles")
    fun createRole(
        @PathVariable portfolioId: UUID,
        @Valid @RequestBody request: CreateRoleRequest
    ): ResponseEntity<ApiResponse<PortfolioRoleResponse>> {
        val role = settingsService.createCustomRole(portfolioId, request.name, request.description, request.permissions)
        val response = PortfolioRoleResponse(role.id!!, role.name ?: "", role.description, role.isSystem, role.permissions)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = response, message = "Role created", status = 201))
    }

    @DeleteMapping("/roles/{roleId}")
    fun deleteRole(
        @PathVariable portfolioId: UUID,
        @PathVariable roleId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        settingsService.deleteCustomRole(portfolioId, roleId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Role deleted", status = 200))
    }
}
