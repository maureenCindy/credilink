package com.credilink.entity

import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes

@Entity
@Table(name = "agreement_templates")
class AgreementTemplate : TenantAwareBaseEntity() {

    @Column(name = "tagline", columnDefinition = "TEXT")
    var tagline: String = ""

    @Column(name = "jurisdiction", columnDefinition = "TEXT")
    var jurisdiction: String = ""

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "clauses", columnDefinition = "jsonb", nullable = false)
    var clauses: List<Map<String, Any>> = emptyList()

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "page_config", columnDefinition = "jsonb", nullable = false)
    var pageConfig: Map<String, Any> = emptyMap()
}
