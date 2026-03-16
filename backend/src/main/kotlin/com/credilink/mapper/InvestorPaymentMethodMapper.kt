package com.credilink.mapper

import com.credilink.dto.response.InvestorPaymentMethodResponse
import com.credilink.entity.InvestorPaymentMethod

fun InvestorPaymentMethod.toResponse() = InvestorPaymentMethodResponse(
    id = id.toString(),
    investorId = investorId.toString(),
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
