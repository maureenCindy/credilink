package com.credilink.repository

import com.credilink.entity.InvestorPaymentMethod
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface InvestorPaymentMethodRepository : JpaRepository<InvestorPaymentMethod, UUID> {
    fun findByInvestorIdAndTenantId(investorId: UUID, tenantId: UUID): List<InvestorPaymentMethod>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): InvestorPaymentMethod?
    fun findByInvestorIdAndTenantIdAndIsDefaultTrue(investorId: UUID, tenantId: UUID): InvestorPaymentMethod?
}
