package com.credilink.repository

import com.credilink.entity.LoanStatusHistory
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanStatusHistoryRepository : JpaRepository<LoanStatusHistory, UUID> {
    fun findByLoanIdOrderByChangedAtDesc(loanId: UUID): List<LoanStatusHistory>
}
