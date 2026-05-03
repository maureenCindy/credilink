package com.credilink.entity

import com.credilink.enums.RepaymentStatus
import jakarta.persistence.*
import java.math.BigDecimal
import java.time.LocalDate

@Entity
@Table(name = "repayment_schedules")
class RepaymentSchedule : BaseEntity() {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "loan_id", nullable = false)
    var loan: Loan? = null

    @Column(name = "period_number", nullable = false)
    var periodNumber: Int? = null

    @Column(name = "due_date", nullable = false)
    var dueDate: LocalDate? = null

    @Column(name = "expected_amount", nullable = false, precision = 18, scale = 2)
    var expectedAmount: BigDecimal? = null

    @Column(name = "principal_due", precision = 18, scale = 2)
    var principalDue: BigDecimal? = null

    @Column(name = "interest_due", precision = 18, scale = 2)
    var interestDue: BigDecimal? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: RepaymentStatus = RepaymentStatus.PENDING

    /**
     * How many overdue reminders have fired for this row. Used by RuleBasedScheduler with
     * portfolio.maxRemindersPerLoan as the ceiling — once the count hits the cap, AFTER_DUE
     * triggers stop firing for this row. Implicit reset: when status leaves OVERDUE, the
     * dispatcher's status filter excludes the row anyway.
     */
    @Column(name = "overdue_reminders_sent", nullable = false)
    var overdueRemindersSent: Int = 0
}
