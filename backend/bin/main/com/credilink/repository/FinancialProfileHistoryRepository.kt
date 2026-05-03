package com.credilink.repository

import com.credilink.entity.FinancialProfileHistory
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.time.Instant
import java.util.UUID

interface FinancialProfileHistoryRepository : JpaRepository<FinancialProfileHistory, UUID> {

    /** Get the financial profile that was effective at the given point in time */
    @Query("SELECT h FROM FinancialProfileHistory h WHERE h.userId = :userId AND h.effectiveFrom <= :asOf ORDER BY h.effectiveFrom DESC LIMIT 1")
    fun findEffectiveAt(@Param("userId") userId: UUID, @Param("asOf") asOf: Instant): FinancialProfileHistory?

    fun findByUserIdOrderByEffectiveFromDesc(userId: UUID): List<FinancialProfileHistory>
}
