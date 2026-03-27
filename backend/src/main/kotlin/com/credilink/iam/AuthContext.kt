package com.credilink.iam

import com.credilink.security.CustomUserDetails
import dev.mpofusindie.iam.security.IamUserDetails
import org.springframework.security.core.context.SecurityContextHolder
import java.util.UUID

/**
 * Unified auth context that works with both RepayIntel's CustomUserDetails
 * and IAM's IamUserDetails during the migration period.
 *
 * Controllers call AuthContext.current() to get user info regardless of
 * which auth system is active. After migration is complete and old auth
 * is removed, this can be simplified to IAM-only.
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
         * Works with both CustomUserDetails (old auth) and IamUserDetails (IAM auth).
         */
        fun current(): AuthContext {
            val auth = SecurityContextHolder.getContext().authentication
                ?: throw IllegalStateException("No authentication in SecurityContext")

            return when (val principal = auth.principal) {
                is CustomUserDetails -> AuthContext(
                    userId = principal.id,
                    tenantId = principal.tenantId,
                    email = principal.username,
                    role = principal.role
                )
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
