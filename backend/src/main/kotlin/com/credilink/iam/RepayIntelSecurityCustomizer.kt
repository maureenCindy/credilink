package com.credilink.iam

import dev.mpofusindie.iam.spi.IamSecurityCustomizer
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.stereotype.Component

/**
 * Adds RepayIntel-specific security rules after IAM has configured its defaults.
 *
 * Permits additional endpoints that are public in RepayIntel but not known to IAM:
 * OTP request, tenant signup, invite acceptance, billing webhook, contact form,
 * and WebSocket endpoints.
 *
 * Note: iam.security.additional-permit-all in application.yml handles most of these.
 * This customizer exists for rules that need programmatic configuration (e.g.,
 * method-level security, custom matchers, or rules that depend on beans).
 */
@Component
class RepayIntelSecurityCustomizer : IamSecurityCustomizer {

    override fun customize(http: HttpSecurity) {
        http.authorizeHttpRequests { auth ->
            auth
                .requestMatchers("/api/v1/auth/otp/request").permitAll()
                .requestMatchers("/api/v1/tenants/signup").permitAll()
                .requestMatchers("/api/v1/users/accept-invite").permitAll()
                .requestMatchers("/api/v1/billing/webhook").permitAll()
                .requestMatchers("/api/v1/contact").permitAll()
                .requestMatchers("/ws/**").permitAll()
        }
    }
}
