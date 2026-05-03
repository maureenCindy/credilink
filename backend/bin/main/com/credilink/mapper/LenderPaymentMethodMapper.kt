package com.credilink.mapper

import com.credilink.dto.response.LenderPaymentMethodResponse
import com.credilink.entity.LenderPaymentMethod

fun LenderPaymentMethod.toResponse() = LenderPaymentMethodResponse(
    id = id.toString(),
    lenderId = lenderId.toString(),
    method = method!!,
    label = label!!,
    accountName = accountName,
    accountNumber = accountNumber,
    bankName = bankName,
    branchCode = branchCode,
    mobileProvider = mobileProvider,
    currency = currency,
    isDefault = isDefault,
    createdAt = createdAt.toString(),
    updatedAt = updatedAt.toString()
)
