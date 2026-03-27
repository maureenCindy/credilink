package com.credilink.tenant

import com.credilink.security.CustomUserDetails
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.core.annotation.Order
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter

@Component
@Order(2) // After JwtAuthFilter (Order 1)
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)
class TenantFilter : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        filterChain: FilterChain
    ) {
        try {
            val authentication = SecurityContextHolder.getContext().authentication
            if (authentication?.principal is CustomUserDetails) {
                val userDetails = authentication.principal as CustomUserDetails
                TenantContext.setCurrentTenant(userDetails.tenantId)
            }
            filterChain.doFilter(request, response)
        } finally {
            TenantContext.clear()
        }
    }
}
