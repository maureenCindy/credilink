package com.credilink.entity

import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(name = "loan_comments")
class LoanComment : TenantAwareBaseEntity() {

    @Column(name = "loan_id", nullable = false)
    var loanId: UUID? = null

    @Column(name = "author_id", nullable = false)
    var authorId: UUID? = null

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    var content: String? = null
}
