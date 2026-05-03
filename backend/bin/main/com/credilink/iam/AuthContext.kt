package com.credilink.iam

import dev.mpofusindie.iam.security.IamUserDetails
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.web.context.request.RequestContextHolder
import org.springframework.web.context.request.ServletRequestAttributes
import java.util.UUID

/**
 * Unified auth context that extracts user info from IAM's IamUserDetails.
 *
 * The `role` field resolves the user's portfolio-scoped role (Admin, Finance, Loan Officer)
 * by reading the X-Portfolio-Id header and looking up the portfolio membership.
 * Falls back to the IAM global role if no portfolio context.
 */
data class AuthContext(
    val userId: UUID,
    val tenantId: UUID,
    val email: String,
    val role: String
) {
    companion object {
        // Lazy-resolved from Spring context
        private var portfolioRoleResolver: PortfolioRoleResolver? = null

        fun setResolver(resolver: PortfolioRoleResolver) {
            portfolioRoleResolver = resolver
        }

        fun current(): AuthContext {
            val auth = SecurityContextHolder.getContext().authentication
                ?: throw IllegalStateException("No authentication in SecurityContext")

            return when (val principal = auth.principal) {
                is IamUserDetails -> {
                    val userId = principal.userId
                    val portfolioId = extractPortfolioId()
                    val role = portfolioRoleResolver?.resolve(userId, portfolioId)
                        ?: extractIamRole(principal)

                    AuthContext(
                        userId = userId,
                        tenantId = principal.tenantId,
                        email = principal.username,
                        role = role
                    )
                }
                else -> throw IllegalStateException(
                    "Unexpected principal type: ${principal?.javaClass?.name}"
                )
            }
        }

        private fun extractPortfolioId(): UUID? {
            return try {
                val request = (RequestContextHolder.getRequestAttributes() as? ServletRequestAttributes)?.request
                request?.getHeader("X-Portfolio-Id")?.let { UUID.fromString(it) }
            } catch (_: Exception) { null }
        }

        private fun extractIamRole(details: IamUserDetails): String {
            return details.authorities
                .firstOrNull()
                ?.authority
                ?.removePrefix("ROLE_")
                ?: "USER"
        }
    }
}

/**
 * Resolves the user's portfolio role from portfolio membership.
 */
interface PortfolioRoleResolver {
    fun resolve(userId: UUID, portfolioId: UUID?): String?
}
