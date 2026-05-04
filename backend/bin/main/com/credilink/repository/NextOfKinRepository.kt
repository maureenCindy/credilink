package com.credilink.repository

import com.credilink.entity.NextOfKin
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface NextOfKinRepository : JpaRepository<NextOfKin, UUID> {
    /**
     * @deprecated Cross-tenant: a caller passing a guessed lenderId could fetch a NOK record
     * belonging to another tenant (NOK is the lender's beneficiary contact and contains PII).
     * Use [findByLenderIdAndTenantId].
     */
    @Deprecated(
        "Tenant-unsafe — use findByLenderIdAndTenantId",
        ReplaceWith("findByLenderIdAndTenantId(lenderId, tenantId)")
    )
    fun findByLenderId(lenderId: UUID): NextOfKin?

    fun findByLenderIdAndTenantId(lenderId: UUID, tenantId: UUID): NextOfKin?
}
