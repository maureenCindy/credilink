package com.credilink.repository

import com.credilink.entity.ExchangeRate
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.time.LocalDate
import java.util.UUID

interface ExchangeRateRepository : JpaRepository<ExchangeRate, UUID> {
    fun findByFromCurrencyAndToCurrencyAndEffectiveDate(
        from: String, to: String, date: LocalDate
    ): ExchangeRate?

    fun findByTenantIdOrderByEffectiveDateDesc(tenantId: UUID, pageable: Pageable): Page<ExchangeRate>

    fun findByIdAndTenantId(id: UUID, tenantId: UUID): ExchangeRate?

    @Query(
        "SELECT DISTINCT e.fromCurrency FROM ExchangeRate e WHERE e.tenantId = :tenantId " +
        "UNION SELECT DISTINCT e.toCurrency FROM ExchangeRate e WHERE e.tenantId = :tenantId"
    )
    fun findDistinctCurrenciesByTenantId(@Param("tenantId") tenantId: UUID): List<String>

    fun findTopByFromCurrencyAndToCurrencyAndTenantIdOrderByEffectiveDateDesc(
        from: String, to: String, tenantId: UUID
    ): ExchangeRate?

    fun findByTenantIdAndFromCurrencyAndToCurrencyAndEffectiveDate(
        tenantId: UUID, fromCurrency: String, toCurrency: String, effectiveDate: LocalDate
    ): ExchangeRate?
}
