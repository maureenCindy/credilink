package com.credilink.repository

import com.credilink.entity.LenderPaymentInstruction
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface LenderPaymentInstructionRepository : JpaRepository<LenderPaymentInstruction, UUID> {
    fun findByLenderIdAndTenantId(lenderId: UUID, tenantId: UUID): LenderPaymentInstruction?
}
