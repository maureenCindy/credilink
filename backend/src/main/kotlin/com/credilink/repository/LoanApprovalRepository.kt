package com.credilink.repository

import com.credilink.entity.LoanApproval
import com.credilink.enums.ApprovalDecision
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanApprovalRepository : JpaRepository<LoanApproval, UUID> {
    fun findByLoanIdOrderByDecidedAtDesc(loanId: UUID): List<LoanApproval>
    fun deleteByLoanId(loanId: UUID)
    fun countByLoanIdAndDecision(loanId: UUID, decision: ApprovalDecision): Long
    fun existsByLoanIdAndApproverIdAndDecision(loanId: UUID, approverId: UUID, decision: ApprovalDecision): Boolean
}
