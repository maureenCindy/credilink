package com.credilink.config

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.beans.factory.annotation.Value
import org.springframework.http.HttpStatus
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

/**
 * Simple in-memory rate limiter for unauthenticated endpoints (auth, signup).
 * Limits requests per IP using a sliding window.
 */
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)
@Component
class RateLimitFilter(
    @Value("\${app.rate-limit.max-requests:10}") private val maxRequests: Int,
    @Value("\${app.rate-limit.window-ms:60000}") private val windowMs: Long
) : OncePerRequestFilter() {

    private val buckets = ConcurrentHashMap<String, RateBucket>()

    companion object {
        private const val CLEANUP_THRESHOLD = 10_000

        private val RATE_LIMITED_PATHS = listOf(
            "/api/v1/auth/otp/request",
            "/api/v1/auth/otp/verify",
            "/api/v1/auth/google",
            "/api/v1/tenants/signup",
            "/api/v1/users/accept-invite"
        )
    }

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        filterChain: FilterChain
    ) {
        val path = request.requestURI
        if (RATE_LIMITED_PATHS.none { path.startsWith(it) }) {
            filterChain.doFilter(request, response)
            return
        }

        val clientIp = request.getHeader("X-Forwarded-For")?.split(",")?.firstOrNull()?.trim()
            ?: request.remoteAddr
        val key = "$clientIp:$path"

        cleanupIfNeeded()

        val bucket = buckets.computeIfAbsent(key) { RateBucket(windowMs) }
        if (!bucket.tryConsume(maxRequests, windowMs)) {
            response.status = HttpStatus.TOO_MANY_REQUESTS.value()
            response.contentType = "application/json"
            response.writer.write("""{"message":"Too many requests. Please try again later.","status":429}""")
            return
        }

        filterChain.doFilter(request, response)
    }

    private fun cleanupIfNeeded() {
        if (buckets.size > CLEANUP_THRESHOLD) {
            val now = System.currentTimeMillis()
            buckets.entries.removeIf { now - it.value.windowStart.get() > windowMs * 2 }
        }
    }

    private class RateBucket(@Suppress("UNUSED_PARAMETER") windowMs: Long) {
        val windowStart = AtomicLong(System.currentTimeMillis())
        private val count = AtomicInteger(0)

        fun tryConsume(maxRequests: Int, windowMs: Long): Boolean {
            val now = System.currentTimeMillis()
            if (now - windowStart.get() > windowMs) {
                windowStart.set(now)
                count.set(1)
                return true
            }
            return count.incrementAndGet() <= maxRequests
        }
    }
}
