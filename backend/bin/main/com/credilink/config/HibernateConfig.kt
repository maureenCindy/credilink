package com.credilink.config

import com.credilink.tenant.TenantInterceptor
import org.springframework.boot.autoconfigure.orm.jpa.HibernatePropertiesCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

@Configuration
class HibernateConfig(
    private val tenantInterceptor: TenantInterceptor
) {

    @Bean
    fun hibernateInterceptorCustomizer(): HibernatePropertiesCustomizer =
        HibernatePropertiesCustomizer { properties ->
            properties["hibernate.session_factory.interceptor"] = tenantInterceptor
        }
}
