package com.credilink.dto.response

data class ExchangeRateResponse(
    val id: String,
    val fromCurrency: String,
    val toCurrency: String,
    val rate: String,
    val source: String?,
    val effectiveDate: String,
    val createdAt: String
)

data class CurrencyLimitResponse(
    val maxCurrencies: Int,
    val currentCurrencies: List<String>,
    val canAddMore: Boolean
)
