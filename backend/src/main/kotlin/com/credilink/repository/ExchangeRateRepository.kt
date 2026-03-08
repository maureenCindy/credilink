package com.credilink.repository

import com.credilink.entity.ExchangeRate
import org.springframework.data.jpa.repository.JpaRepository
import java.time.LocalDate
import java.util.UUID

interface ExchangeRateRepository : JpaRepository<ExchangeRate, UUID> {
    fun findByFromCurrencyAndToCurrencyAndEffectiveDate(
        from: String, to: String, date: LocalDate
    ): ExchangeRate?
}
