package com.credilink.mapper

import com.credilink.dto.response.LenderResponse
import com.credilink.dto.response.NextOfKinResponse
import com.credilink.entity.Lender
import com.credilink.entity.NextOfKin
import com.credilink.permission.ResponseShaper

fun Lender.toResponse(masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): LenderResponse {
    val e = "lenders"
    val m = ResponseShaper.MASKED
    return LenderResponse(
        id = id.toString(),
        lenderCode = lenderCode!!,
        lenderType = lenderType,
        surname = masker.mask(e, "basic", surname, m)!!,
        firstName = masker.mask(e, "basic", firstName, m)!!,
        companyName = companyName,
        idNumber = masker.mask(e, "full", idNumber, m),
        email = masker.mask(e, "basic", email, m),
        phone = masker.mask(e, "standard", phone, m),
        address = masker.mask(e, "standard", address, m),
        preferredCurrency = masker.mask(e, "standard", preferredCurrency, m),
        notificationChannel = masker.mask(e, "standard", notificationChannel, m),
        status = status.name,
        createdAt = createdAt.toString()
    )
}

fun NextOfKin.toResponse(masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): NextOfKinResponse {
    val e = "lenders"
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
