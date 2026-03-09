package com.credilink.mapper

import com.credilink.dto.response.ExchangeRateResponse
import com.credilink.entity.ExchangeRate

fun ExchangeRate.toResponse() = ExchangeRateResponse(
    id = id.toString(),
    fromCurrency = fromCurrency!!,
    toCurrency = toCurrency!!,
    rate = rate.toString(),
    source = source,
    effectiveDate = effectiveDate.toString(),
    createdAt = createdAt.toString()
)
