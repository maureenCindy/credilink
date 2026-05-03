package com.credilink.tenant

import com.credilink.entity.TenantAwareBaseEntity
import org.hibernate.Interceptor
import org.hibernate.type.Type
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Hibernate interceptor that acts as a safety net for multi-tenant data isolation.
 *
 * - On insert: auto-sets tenantId from TenantContext if the entity doesn't already have one.
 * - On update: verifies that the entity's tenantId matches the current TenantContext,
 *   preventing accidental cross-tenant writes.
 */
@Component
class TenantInterceptor : Interceptor {

    private val log = LoggerFactory.getLogger(TenantInterceptor::class.java)

    override fun onSave(
        entity: Any,
        id: Any?,
        state: Array<out Any?>,
        propertyNames: Array<out String>,
        types: Array<out Type>
    ): Boolean {
        if (entity is TenantAwareBaseEntity) {
            val currentTenantId = TenantContext.getCurrentTenant()
            if (entity.tenantId == null && currentTenantId != null) {
                entity.tenantId = currentTenantId
                val index = propertyNames.indexOf("tenantId")
                if (index >= 0) {
                    @Suppress("UNCHECKED_CAST")
                    (state as Array<Any?>)[index] = currentTenantId
                }
                log.debug("TenantInterceptor set tenantId={} on insert for {}", currentTenantId, entity::class.simpleName)
                return true
            }
        }
        return false
    }

    override fun onFlushDirty(
        entity: Any,
        id: Any?,
        currentState: Array<out Any?>,
        previousState: Array<out Any?>?,
        propertyNames: Array<out String>,
        types: Array<out Type>
    ): Boolean {
        if (entity is TenantAwareBaseEntity) {
            val currentTenantId = TenantContext.getCurrentTenant()
            if (currentTenantId != null && entity.tenantId != null && entity.tenantId != currentTenantId) {
                throw IllegalStateException(
                    "Cross-tenant write denied: entity ${entity::class.simpleName}(id=$id) " +
                        "belongs to tenant ${entity.tenantId} but current context is tenant $currentTenantId"
                )
            }
        }
        return false
    }
}
