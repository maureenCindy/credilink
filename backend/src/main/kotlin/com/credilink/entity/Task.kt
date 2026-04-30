package com.credilink.entity

import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskClosureReason
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import jakarta.persistence.*
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "tasks")
class Task : TenantAwareBaseEntity() {

    @Column(name = "title", nullable = false, length = 255)
    var title: String? = null

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null

    @Column(name = "parent_task_id")
    var parentTaskId: UUID? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 20)
    var category: TaskCategory? = null

    @Column(name = "assigned_to")
    var assignedTo: UUID? = null

    @Column(name = "loan_id")
    var loanId: UUID? = null

    @Column(name = "payment_id")
    var paymentId: UUID? = null

    @Column(name = "repayment_schedule_id")
    var repaymentScheduleId: UUID? = null

    @Column(name = "lender_id")
    var lenderId: UUID? = null

    @Column(name = "due_date")
    var dueDate: LocalDate? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false)
    var priority: TaskPriority = TaskPriority.MEDIUM

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: TaskStatus = TaskStatus.OPEN

    @Column(name = "completed_at")
    var completedAt: Instant? = null

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "task_assigned_roles", joinColumns = [JoinColumn(name = "task_id")])
    @Column(name = "role", nullable = false, length = 50)
    var assignedRoles: MutableList<String> = mutableListOf()

    @Column(name = "completed_by")
    var completedBy: UUID? = null

    @Column(name = "automation_rule_id")
    var automationRuleId: UUID? = null

    @Column(name = "automation_rule_name", length = 255)
    var automationRuleName: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "closure_reason", length = 30)
    var closureReason: TaskClosureReason? = null
}
