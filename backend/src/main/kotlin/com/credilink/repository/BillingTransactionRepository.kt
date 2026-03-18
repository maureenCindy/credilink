package com.credilink.repository

import com.credilink.entity.BillingTransaction
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface BillingTransactionRepository : JpaRepository<BillingTransaction, UUID> {
    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<BillingTransaction>
    fun findByCheckoutId(checkoutId: String): BillingTransaction?
}
