package com.credilink.config

import com.credilink.security.CustomUserDetails
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.AuditorAware
import org.springframework.data.jpa.repository.config.EnableJpaAuditing
import org.springframework.security.core.context.SecurityContextHolder
import java.util.Optional
import java.util.UUID

@Configuration
@EnableJpaAuditing(auditorAwareRef = "appAuditorAware")
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)
class JpaAuditConfig {
    @Bean("appAuditorAware")
    fun auditorAware(): AuditorAware<UUID> = AuditorAware {
        val authentication = SecurityContextHolder.getContext().authentication
        if (authentication?.principal is CustomUserDetails) {
            Optional.of((authentication.principal as CustomUserDetails).id)
        } else {
            Optional.empty()
        }
    }
}
