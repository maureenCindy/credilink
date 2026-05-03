package com.credilink.repository

import com.credilink.entity.LoanMovement
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanMovementRepository : JpaRepository<LoanMovement, UUID> {
    fun findByLoanId(loanId: UUID): List<LoanMovement>
}
