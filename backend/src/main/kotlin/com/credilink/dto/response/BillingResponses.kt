package com.credilink.dto.response

import java.math.BigDecimal
import java.time.Instant

data class CheckoutResponse(
    val checkoutId: String,
    val redirectUrl: String
)

data class BillingTransactionResponse(
    val id: String,
    val targetTier: String,
    val amount: BigDecimal,
    val currency: String,
    val status: String,
    val createdAt: Instant
)

data class SubscriptionPlanResponse(
    val id: String,
    val tier: String,
    val maxInvestors: Int,
    val maxLoans: Int,
    val maxUsers: Int,
    val features: List<String>,
    val monthlyPrice: BigDecimal,
    val monthlyPriceZar: BigDecimal
)
