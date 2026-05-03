package com.credilink.repository

import com.credilink.entity.LoanComment
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanCommentRepository : JpaRepository<LoanComment, UUID> {
    fun findByLoanIdAndTenantIdOrderByCreatedAtAsc(loanId: UUID, tenantId: UUID): List<LoanComment>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): LoanComment?
    fun countByLoanIdAndTenantId(loanId: UUID, tenantId: UUID): Long
}
