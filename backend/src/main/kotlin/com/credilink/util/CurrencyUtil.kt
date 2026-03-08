package com.credilink.util

object CurrencyUtil {
    val SUPPORTED_CURRENCIES = setOf("USD", "ZAR", "GBP", "EUR", "ZWG")

    fun isSupported(currency: String): Boolean = SUPPORTED_CURRENCIES.contains(currency.uppercase())
}
