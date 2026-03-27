package com.credilink.repository

import com.credilink.entity.LenderPaymentMethod
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LenderPaymentMethodRepository : JpaRepository<LenderPaymentMethod, UUID> {
    fun findByLenderIdAndTenantId(lenderId: UUID, tenantId: UUID): List<LenderPaymentMethod>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): LenderPaymentMethod?
    fun findByLenderIdAndTenantIdAndIsDefaultTrue(lenderId: UUID, tenantId: UUID): LenderPaymentMethod?
}
