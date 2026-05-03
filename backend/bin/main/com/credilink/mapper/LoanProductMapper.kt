package com.credilink.mapper

import com.credilink.dto.response.LoanProductResponse
import com.credilink.entity.LoanProduct

fun LoanProduct.toResponse() = LoanProductResponse(
    id = id.toString(),
    name = name,
    description = description,
    interestMethod = interestMethod?.name ?: "",
    compoundingFrequency = compoundingFrequency?.name,
    rateType = rateType.name,
    rateFrequency = rateFrequency,
    allowedPaymentFrequencies = getAllowedFrequencyList().map { it.name },
    defaultPaymentFrequency = defaultPaymentFrequency?.name ?: "",
    principalPaymentType = principalPaymentType?.name ?: "",
    interestPaymentTiming = interestPaymentTiming.name,
    gracePeriodType = gracePeriodType.name,
    gracePeriodDuration = gracePeriodDuration,
    defaultRate = defaultRate?.toPlainString(),
    defaultTenor = defaultTenor,
    minPrincipal = minPrincipal?.toPlainString(),
    maxPrincipal = maxPrincipal?.toPlainString(),
    minRate = minRate?.toPlainString(),
    maxRate = maxRate?.toPlainString(),
    minTenor = minTenor,
    maxTenor = maxTenor,
    currency = currency,
    isActive = isActive,
)
