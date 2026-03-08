package com.credilink.util

import java.time.LocalDate
import java.time.format.DateTimeFormatter

object InvestorCodeGenerator {
    private val dateFormatter = DateTimeFormatter.ofPattern("ddMMyy")

    fun generate(firstName: String, lastName: String): String {
        val prefix = "INV"
        val initials = "${firstName.first().uppercase()}${lastName.first().uppercase()}"
        val datePart = LocalDate.now().format(dateFormatter)
        return "$prefix$initials$datePart"
    }
}
