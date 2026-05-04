package com.credilink.repository

import com.credilink.entity.LoanDocument
import com.credilink.enums.LoanDocumentType
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanDocumentRepository : JpaRepository<LoanDocument, UUID> {
    /**
     * @deprecated Cross-tenant: a caller passing a guessed loanId could enumerate loan
     * documents across tenants. Use [findByLoanIdAndTenantId].
     */
    @Deprecated(
        "Tenant-unsafe — use findByLoanIdAndTenantId",
        ReplaceWith("findByLoanIdAndTenantId(loanId, tenantId)")
    )
    fun findByLoanId(loanId: UUID): List<LoanDocument>

    fun findByLoanIdAndTenantId(loanId: UUID, tenantId: UUID): List<LoanDocument>

    fun findByLoanIdAndDocumentType(loanId: UUID, documentType: LoanDocumentType): List<LoanDocument>
    fun findByLoanIdAndDocumentTypeAndTenantId(
        loanId: UUID,
        documentType: LoanDocumentType,
        tenantId: UUID,
    ): List<LoanDocument>

    fun existsByLoanIdAndDocumentType(loanId: UUID, documentType: LoanDocumentType): Boolean
    fun existsByLoanIdAndDocumentTypeAndTenantId(
        loanId: UUID,
        documentType: LoanDocumentType,
        tenantId: UUID,
    ): Boolean

    fun existsByLoanIdAndDocumentTypeIn(loanId: UUID, documentTypes: Collection<LoanDocumentType>): Boolean
    fun existsByLoanIdAndDocumentTypeInAndTenantId(
        loanId: UUID,
        documentTypes: Collection<LoanDocumentType>,
        tenantId: UUID,
    ): Boolean

    fun findByIdAndTenantId(id: UUID, tenantId: UUID): LoanDocument?
}
