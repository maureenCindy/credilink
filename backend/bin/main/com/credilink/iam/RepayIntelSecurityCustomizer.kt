package com.credilink.iam

import dev.mpofusindie.iam.spi.IamSecurityCustomizer
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.stereotype.Component

/**
 * Hook for RepayIntel-specific security rules.
 *
 * Public endpoints (OTP request, signup, invite, webhook, contact, WebSocket)
 * are configured via iam.security.additional-permit-all in application.yml.
 * This customizer is reserved for rules that require programmatic configuration
 * (e.g., method-level security, custom matchers that depend on beans).
 *
 * Note: Cannot add permitAll() rules here — IAM's SecurityConfig applies
 * anyRequest().authenticated() before customizers run.
 */
@Component
class RepayIntelSecurityCustomizer : IamSecurityCustomizer {

    override fun customize(http: HttpSecurity) {
        // Public endpoints configured via iam.security.additional-permit-all in YAML.
        // Programmatic rules can be added here if needed in the future,
        // but must not conflict with IAM's anyRequest().authenticated().
    }
}
