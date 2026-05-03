package com.credilink.repository

import com.credilink.entity.LoanDocument
import com.credilink.enums.LoanDocumentType
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanDocumentRepository : JpaRepository<LoanDocument, UUID> {
    fun findByLoanId(loanId: UUID): List<LoanDocument>
    fun findByLoanIdAndDocumentType(loanId: UUID, documentType: LoanDocumentType): List<LoanDocument>
    fun existsByLoanIdAndDocumentType(loanId: UUID, documentType: LoanDocumentType): Boolean
    fun existsByLoanIdAndDocumentTypeIn(loanId: UUID, documentTypes: Collection<LoanDocumentType>): Boolean
}
