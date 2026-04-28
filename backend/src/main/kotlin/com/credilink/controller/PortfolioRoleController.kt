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

    @GetMapping("/templates")
    fun getTemplates(): ResponseEntity<ApiResponse<List<TemplateResponse>>> {
        val templates = roleService.getStarterTemplates()
        return ResponseEntity.ok(ApiResponse(data = templates, message = "Success", status = 200))
    }

    @PostMapping
    fun createRole(
        @PathVariable portfolioId: UUID,
        @RequestBody request: CreateRoleRequest,
    ): ResponseEntity<ApiResponse<RoleResponse>> {
        val auth = AuthContext.current()
        val role = roleService.createRole(portfolioId, auth.tenantId, request)
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
            .body(ApiResponse(data = role, message = "Role created", status = 201))
    }

    @PatchMapping("/{roleId}")
    fun renameRole(
        @PathVariable portfolioId: UUID,
        @PathVariable roleId: UUID,
        @RequestBody request: RenameRoleRequest,
    ): ResponseEntity<ApiResponse<RoleResponse>> {
        val auth = AuthContext.current()
        val role = roleService.renameRole(portfolioId, roleId, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = role, message = "Role updated", status = 200))
    }

    @DeleteMapping("/{roleId}")
    fun deleteRole(
        @PathVariable portfolioId: UUID,
        @PathVariable roleId: UUID,
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        roleService.deleteRole(portfolioId, roleId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Role deleted", status = 200))
    }
}
