package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "task_automation_rules")
class TaskAutomationRule {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "trigger_type", nullable = false, length = 50)
    var triggerType: String = ""

    @Column(name = "days_offset", nullable = false)
    var daysOffset: Int = 0

    @Column(name = "cron_day_of_month")
    var cronDayOfMonth: Int? = null

    @Column(name = "loan_status_trigger", length = 30)
    var loanStatusTrigger: String? = null

    @Column(name = "task_title", nullable = false, length = 255)
    var taskTitle: String = ""

    @Column(name = "task_description", columnDefinition = "TEXT")
    var taskDescription: String? = null

    /**
     * Nullable so role-delete cascade can clear it (Owner reassigns when re-editing the rule).
     * RuleBasedScheduler treats null as "unassigned" — task is created but assignedTo stays null.
     */
    @Column(name = "assignee_role", length = 50)
    var assigneeRole: String? = null

    @Column(name = "priority", nullable = false, length = 20)
    var priority: String = "MEDIUM"

    @Column(name = "category", nullable = false, length = 30)
    var category: String = "custom"

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = true

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant = Instant.now()
}
