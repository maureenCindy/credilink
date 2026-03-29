package com.credilink.iam

import dev.mpofusindie.iam.service.ScopeService
import dev.mpofusindie.iam.spi.IamScopeResolver
import dev.mpofusindie.iam.spi.ScopeContext
import jakarta.servlet.http.HttpServletRequest
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Tells IAM how to extract the portfolio scope from incoming requests.
 *
 * Resolution strategy (in order):
 * 1. X-Portfolio-Id request header (set by frontend interceptor)
 * 2. portfolioId path variable (from URL like /api/v1/portfolios/{portfolioId}/...)
 * 3. null → tenant-wide evaluation (no portfolio context)
 */
@Component
class PortfolioScopeResolver(
    private val scopeService: ScopeService
) : IamScopeResolver {

    private val log = LoggerFactory.getLogger(javaClass)

    // Matches /api/v1/portfolios/{uuid}/...
    private val pathPattern = Regex("/api/v1/portfolios/([a-f0-9-]{36})")

    override fun resolveScope(request: HttpServletRequest): ScopeContext? {
        val portfolioId = extractPortfolioId(request) ?: return null

        // Look up the IAM scope by external ID
        val tenantId = try {
            AuthContext.current().tenantId
        } catch (e: Exception) {
            return null // No auth context yet
        }

        val scope = scopeService.findByExternalId(tenantId, PortfolioScopeManager.SCOPE_TYPE, portfolioId)
        if (scope == null) {
            log.debug("No IAM scope found for portfolio {} in tenant {}", portfolioId, tenantId)
            return null
        }

        return ScopeContext(PortfolioScopeManager.SCOPE_TYPE, scope.id!!)
    }

    private fun extractPortfolioId(request: HttpServletRequest): String? {
        // 1. Check header first (set by frontend)
        request.getHeader("X-Portfolio-Id")?.takeIf { it.isNotBlank() }?.let { return it }

        // 2. Extract from URL path
        val match = pathPattern.find(request.requestURI)
        return match?.groupValues?.get(1)
    }
}
