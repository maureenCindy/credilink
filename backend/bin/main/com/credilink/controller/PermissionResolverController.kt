package com.credilink.controller

import com.credilink.iam.AuthContext
import com.credilink.iam.PortfolioScopeManager
import dev.mpofusindie.iam.dto.ResolvedPermissions
import dev.mpofusindie.iam.service.PermissionResolverService
import dev.mpofusindie.iam.service.ScopeService
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

/**
 * Resolves IAM permissions for the current user within a portfolio scope.
 * Translates the portfolio UUID to the IAM scope UUID before calling IAM's resolver.
 */
@RestController
@RequestMapping("/api/v1/me")
class PermissionResolverController(
    private val permissionResolverService: PermissionResolverService,
    private val scopeService: ScopeService
) {

    @GetMapping("/permissions")
    fun getPermissions(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ResolvedPermissions> {
        val auth = AuthContext.current()

        val iamScopeId = if (portfolioId != null) {
            scopeService.findByExternalId(auth.tenantId, PortfolioScopeManager.SCOPE_TYPE, portfolioId.toString())?.id
        } else null

        val resolved = permissionResolverService.resolve(auth.userId, auth.tenantId, iamScopeId)
        return ResponseEntity.ok(resolved)
    }
}
