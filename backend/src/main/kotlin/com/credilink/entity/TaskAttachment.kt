package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "task_attachments")
class TaskAttachment : TenantAwareBaseEntity() {

    @Column(name = "task_id", nullable = false)
    var taskId: UUID? = null

    @Column(name = "file_name", nullable = false, length = 255)
    var fileName: String? = null

    @Column(name = "file_path", nullable = false, length = 500)
    var filePath: String? = null

    @Column(name = "file_size", nullable = false)
    var fileSize: Long = 0

    @Column(name = "mime_type", length = 100)
    var mimeType: String? = null

    @Column(name = "uploaded_by", nullable = false)
    var uploadedBy: UUID? = null

    @Column(name = "uploaded_at", nullable = false)
    var uploadedAt: Instant? = null
}
