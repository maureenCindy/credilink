package com.credilink.mapper

import com.credilink.dto.response.InvestorResponse
import com.credilink.dto.response.NextOfKinResponse
import com.credilink.entity.Investor
import com.credilink.entity.NextOfKin

fun Investor.toResponse() = InvestorResponse(
    id = id.toString(),
    investorCode = investorCode!!,
    surname = surname!!,
    firstName = firstName!!,
    nationalId = nationalId,
    nationality = nationality,
    dateOfBirth = dateOfBirth?.toString(),
    email = email!!,
    phone = phone!!,
    physicalAddress = physicalAddress,
    preferredCurrencies = preferredCurrencies.split(",").map { it.trim() }.filter { it.isNotEmpty() },
    preferredChannels = preferredChannels.split(",").map { it.trim() }.filter { it.isNotEmpty() },
    bankName = bankName,
    bankAccountNumber = bankAccountNumber,
    bankBranchCode = bankBranchCode,
    taxId = taxId,
    status = status.name,
    createdAt = createdAt.toString()
)

fun NextOfKin.toResponse() = NextOfKinResponse(
    id = id.toString(),
    fullName = fullName!!,
    relationship = relationship!!,
    phone = phone!!,
    email = email,
    physicalAddress = physicalAddress
)
