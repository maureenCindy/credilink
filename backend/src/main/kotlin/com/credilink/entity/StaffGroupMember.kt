package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "staff_group_members")
class StaffGroupMember {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id", nullable = false)
    var group: StaffGroup? = null

    @Column(name = "user_id", nullable = false)
    var userId: UUID? = null

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null

    @Column(name = "joined_at")
    var joinedAt: Instant? = Instant.now()
}
