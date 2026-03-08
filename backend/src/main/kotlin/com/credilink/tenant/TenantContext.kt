package com.credilink.tenant

import java.util.UUID

object TenantContext {
    private val currentTenant = ThreadLocal<UUID?>()

    fun getCurrentTenant(): UUID? = currentTenant.get()

    fun setCurrentTenant(tenantId: UUID?) {
        currentTenant.set(tenantId)
    }

    fun clear() {
        currentTenant.remove()
    }

    fun requireCurrentTenant(): UUID =
        getCurrentTenant() ?: throw IllegalStateException("Tenant context not set")
}
