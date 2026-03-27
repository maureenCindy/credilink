package com.credilink.iam

import dev.mpofusindie.iam.security.IamUserDetails
import org.springframework.security.core.context.SecurityContextHolder
import java.util.UUID

/**
 * Unified auth context that extracts user info from IAM's IamUserDetails.
 *
 * Controllers call AuthContext.current() to get user info without
 * depending on @AuthenticationPrincipal parameter injection.
 *
 * Since IAM and RepayIntel share the `users` table, the userId and
 * tenantId from IAM's IamUserDetails map directly to RepayIntel's User.
 */
data class AuthContext(
    val userId: UUID,
    val tenantId: UUID,
    val email: String,
    val role: String
) {
    companion object {
        /**
         * Extract auth context from the current SecurityContext.
         * Expects IAM's IamUserDetails as the principal.
         */
        fun current(): AuthContext {
            val auth = SecurityContextHolder.getContext().authentication
                ?: throw IllegalStateException("No authentication in SecurityContext")

            return when (val principal = auth.principal) {
                is IamUserDetails -> AuthContext(
                    userId = principal.userId,
                    tenantId = principal.tenantId,
                    email = principal.username,
                    role = extractRole(principal)
                )
                else -> throw IllegalStateException(
                    "Unexpected principal type: ${principal?.javaClass?.name}"
                )
            }
        }

        private fun extractRole(details: IamUserDetails): String {
            // IAM stores roles as a list; RepayIntel uses a single role.
            // Take the first role, or default to STAFF.
            return details.authorities
                .firstOrNull()
                ?.authority
                ?.removePrefix("ROLE_")
                ?: "STAFF"
        }
    }
}
