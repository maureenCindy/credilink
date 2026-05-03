package com.credilink.entity

import jakarta.persistence.*
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "exchange_rates")
class ExchangeRate : TenantAwareBaseEntity() {

    @Column(name = "from_currency", nullable = false, length = 3)
    var fromCurrency: String? = null

    @Column(name = "to_currency", nullable = false, length = 3)
    var toCurrency: String? = null

    @Column(name = "rate", nullable = false, precision = 12, scale = 6)
    var rate: BigDecimal? = null

    @Column(name = "source", length = 50)
    var source: String? = null

    @Column(name = "effective_date", nullable = false)
    var effectiveDate: LocalDate? = null

    @Column(name = "created_by")
    var createdBy: UUID? = null
}
