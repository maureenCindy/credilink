package com.credilink.repository

import com.credilink.entity.Tenant
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository("appTenantRepository")
interface TenantRepository : JpaRepository<Tenant, UUID> {
    fun findBySlug(slug: String): Tenant?
    fun existsBySlug(slug: String): Boolean
    /** Used by the auth resolver to short-circuit Owner role detection without scanning all tenants. */
    fun existsByOwnerUserId(ownerUserId: UUID): Boolean

    /** All tenants owned by a user — typically just one, but the schema doesn't enforce that. */
    fun findByOwnerUserId(ownerUserId: UUID): List<Tenant>
}
