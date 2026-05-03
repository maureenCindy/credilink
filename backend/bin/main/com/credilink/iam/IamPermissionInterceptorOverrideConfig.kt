package com.credilink.iam

import com.credilink.repository.TenantRepository
import dev.mpofusindie.iam.service.PermissionResolverService
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * Registers our RepayIntelPermissionEnforcementInterceptor under the IAM library's bean name
 * so it overrides the default. Bean-method registration runs after component scanning, where
 * spring.main.allow-bean-definition-overriding=true allows redefinition. A @Component on our
 * interceptor with the same explicit name would fail at scan time before the override kicks in.
 */
@Configuration
class IamPermissionInterceptorOverrideConfig {

    @Bean(name = ["iamPermissionEnforcementInterceptor"])
    fun iamPermissionEnforcementInterceptor(
        permissionResolverService: PermissionResolverService,
        tenantRepository: TenantRepository
    ): RepayIntelPermissionEnforcementInterceptor =
        RepayIntelPermissionEnforcementInterceptor(permissionResolverService, tenantRepository)
}
