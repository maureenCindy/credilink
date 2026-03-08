package com.credilink.repository

import com.credilink.entity.LoanDocument
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanDocumentRepository : JpaRepository<LoanDocument, UUID> {
    fun findByLoanId(loanId: UUID): List<LoanDocument>
}
