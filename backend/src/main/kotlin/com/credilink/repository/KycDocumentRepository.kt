package com.credilink.repository

import com.credilink.entity.KycDocument
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface KycDocumentRepository : JpaRepository<KycDocument, UUID> {
    /**
     * @deprecated Cross-tenant: a caller passing a guessed lenderId could enumerate KYC files
     * across tenants. Use [findByLenderIdAndTenantId] which constrains by tenant.
     */
    @Deprecated(
        "Tenant-unsafe — use findByLenderIdAndTenantId",
        ReplaceWith("findByLenderIdAndTenantId(lenderId, tenantId)")
    )
    fun findByLenderId(lenderId: UUID): List<KycDocument>

    fun findByLenderIdAndTenantId(lenderId: UUID, tenantId: UUID): List<KycDocument>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): KycDocument?
}
