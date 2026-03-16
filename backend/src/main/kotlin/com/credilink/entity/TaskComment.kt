package com.credilink.entity

import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(name = "task_comments")
class TaskComment : TenantAwareBaseEntity() {

    @Column(name = "task_id", nullable = false)
    var taskId: UUID? = null

    @Column(name = "author_id", nullable = false)
    var authorId: UUID? = null

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    var content: String? = null
}
