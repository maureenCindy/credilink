package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.*
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/roles")
class PortfolioRoleController(
    private val roleService: PortfolioRoleService
) {

    @GetMapping
    fun getRoles(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<List<RoleResponse>>> {
        val auth = AuthContext.current()
        val roles = roleService.getRoles(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = roles, message = "Success", status = 200))
    }

    @GetMapping("/schema")
    fun getResourceSchema(): ResponseEntity<ApiResponse<List<ResourceMetadata>>> {
        val schema = roleService.getResourceSchema()
        return ResponseEntity.ok(ApiResponse(data = schema, message = "Success", status = 200))
    }

    @PatchMapping("/{roleId}/permissions")
    fun updatePermissions(
        @PathVariable portfolioId: UUID,
        @PathVariable roleId: UUID,
        @RequestBody request: UpdateRolePermissionsRequest
    ): ResponseEntity<ApiResponse<RoleResponse>> {
        val auth = AuthContext.current()
        val role = roleService.updateRolePermissions(portfolioId, roleId, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = role, message = "Permissions updated", status = 200))
    }
}
