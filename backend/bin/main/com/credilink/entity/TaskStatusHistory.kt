package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "task_status_history")
class TaskStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "task_id", nullable = false)
    var taskId: UUID? = null

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null

    @Column(name = "from_status", length = 20)
    var fromStatus: String? = null

    @Column(name = "to_status", nullable = false, length = 20)
    var toStatus: String? = null

    @Column(name = "changed_by")
    var changedBy: UUID? = null

    @Column(name = "changed_at", nullable = false)
    var changedAt: Instant = Instant.now()
}
