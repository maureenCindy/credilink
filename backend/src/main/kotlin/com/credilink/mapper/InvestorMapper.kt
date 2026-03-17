package com.credilink.mapper

import com.credilink.dto.response.InvestorResponse
import com.credilink.dto.response.NextOfKinResponse
import com.credilink.entity.Investor
import com.credilink.entity.NextOfKin
import com.credilink.permission.ResponseShaper

fun Investor.toResponse(masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): InvestorResponse {
    val e = "investors"
    val m = ResponseShaper.MASKED
    return InvestorResponse(
        id = id.toString(),
        investorCode = investorCode!!,
        surname = masker.mask(e, "basic", surname, m)!!,
        firstName = masker.mask(e, "basic", firstName, m)!!,
        nationalId = masker.mask(e, "full", nationalId, m),
        email = masker.mask(e, "basic", email, m)!!,
        phone = masker.mask(e, "standard", phone, m)!!,
        physicalAddress = masker.mask(e, "standard", physicalAddress, m),
        preferredCurrencies = masker.hideList(e, "standard",
            preferredCurrencies.split(",").map { it.trim() }.filter { it.isNotEmpty() }
        ),
        preferredChannels = masker.hideList(e, "standard",
            preferredChannels.split(",").map { it.trim() }.filter { it.isNotEmpty() }
        ),
        bankName = masker.mask(e, "full", bankName, m),
        bankAccountNumber = masker.mask(e, "full", bankAccountNumber, m),
        bankBranchCode = masker.mask(e, "full", bankBranchCode, m),
        taxId = masker.mask(e, "full", taxId, m),
        status = status.name,
        createdAt = createdAt.toString()
    )
}

fun NextOfKin.toResponse(masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): NextOfKinResponse {
    val e = "investors"
    val m = ResponseShaper.MASKED
    return NextOfKinResponse(
        id = id.toString(),
        fullName = masker.mask(e, "full", fullName, m)!!,
        relationship = masker.mask(e, "full", relationship, m)!!,
        phone = masker.mask(e, "full", phone, m)!!,
        email = masker.mask(e, "full", email, m),
        physicalAddress = masker.mask(e, "full", physicalAddress, m)
    )
}
