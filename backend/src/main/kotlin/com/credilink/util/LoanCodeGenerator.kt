package com.credilink.util

import java.time.LocalDate
import java.time.format.DateTimeFormatter

object LoanCodeGenerator {
    private val dateFormatter = DateTimeFormatter.ofPattern("ddMMyy")

    fun generate(investorFirstName: String, investorLastName: String): String {
        val prefix = "LN"
        val initials = "${investorFirstName.first().uppercase()}${investorLastName.first().uppercase()}"
        val datePart = LocalDate.now().format(dateFormatter)
        return "$prefix$initials$datePart"
    }
}
