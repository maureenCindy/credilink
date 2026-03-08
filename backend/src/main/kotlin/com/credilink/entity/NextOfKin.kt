package com.credilink.entity

import jakarta.persistence.*

@Entity
@Table(name = "next_of_kin")
class NextOfKin : TenantAwareBaseEntity() {

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "investor_id", nullable = false)
    var investor: Investor? = null

    @Column(name = "full_name", nullable = false, length = 200)
    var fullName: String? = null

    @Column(name = "relationship", nullable = false, length = 50)
    var relationship: String? = null

    @Column(name = "phone", nullable = false, length = 20)
    var phone: String? = null

    @Column(name = "email", length = 255)
    var email: String? = null

    @Column(name = "physical_address", columnDefinition = "TEXT")
    var physicalAddress: String? = null
}
