package com.credilink.util

import java.time.LocalDate
import java.time.format.DateTimeFormatter

object LoanCodeGenerator {
    private val dateFormatter = DateTimeFormatter.ofPattern("ddMMyy")

    fun generate(lenderFirstName: String, lenderLastName: String): String {
        val prefix = "LN"
        val initials = "${lenderFirstName.first().uppercase()}${lenderLastName.first().uppercase()}"
        val datePart = LocalDate.now().format(dateFormatter)
        return "$prefix$initials$datePart"
    }
}
