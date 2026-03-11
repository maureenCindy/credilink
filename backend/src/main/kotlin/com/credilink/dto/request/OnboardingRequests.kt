package com.credilink.dto.request

import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class OnboardingWorkspaceRequest(
    @field:NotBlank(message = "Organisation name is required")
    @field:Size(max = 255)
    val organisationName: String,

    @field:NotBlank val country: String,
    @field:NotBlank val timezone: String,
    @field:NotBlank val currency: String,
    @field:NotBlank val notificationChannel: String,
    @field:NotBlank val dateFormat: String,
    @field:NotBlank val numberFormat: String,
)

data class OnboardingAgreementRequest(
    @field:NotBlank val agreementMode: String,
    val allowExternalUpload: Boolean = false,
    val tagline: String = "",
    val jurisdiction: String = "",
    val clauses: List<ClausePayload> = emptyList(),
    val pageConfig: PageConfigPayload = PageConfigPayload(),
)

data class ClausePayload(
    val id: String,
    val order: Int,
    val title: String,
    val body: String,
)

data class PageConfigPayload(
    val paperSize: String = "a4",
    val marginTop: Int = 20,
    val marginBottom: Int = 20,
    val marginLeft: Int = 25,
    val marginRight: Int = 25,
    val fontScale: Int = 100,
)

data class OnboardingStaffGroupPayload(
    @field:NotBlank(message = "Group name is required")
    @field:Size(max = 100)
    val name: String,
    val description: String = "",
    val colour: String = "blue",
    val isSystem: Boolean = false,
    val featureAccess: Map<String, EntityAccessPayload> = emptyMap(),
    val fieldVisibility: Map<String, String> = emptyMap(),
)

data class EntityAccessPayload(
    val enabled: Boolean = false,
    val actions: List<String> = emptyList(),
)

data class OnboardingStaffGroupsRequest(
    @field:Valid
    val groups: List<OnboardingStaffGroupPayload>,
)

data class OnboardingInviteePayload(
    @field:Email(message = "Invalid email")
    @field:NotBlank(message = "Email is required")
    val email: String,
    val fullName: String = "",
    @field:NotBlank val group: String,
)

data class OnboardingInviteRequest(
    @field:Valid
    val invitees: List<OnboardingInviteePayload>,
)
