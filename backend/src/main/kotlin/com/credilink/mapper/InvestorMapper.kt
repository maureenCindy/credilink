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
    preferredCurrency = preferredCurrency!!,
    preferredChannel = preferredChannel!!.name,
    bankName = bankName,
    bankBranchCode = bankBranchCode,
    taxId = taxId,
    isActive = isActive,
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
