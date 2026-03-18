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

    @field:Size(max = 7)
    val brandColor: String? = null,
    @field:Size(max = 500)
    val logoUrl: String? = null,
)

data class OnboardingAgreementRequest(
    @field:NotBlank val agreementMode: String, // NONE, TEMPLATE, UPLOAD
    val allowExternalUpload: Boolean = false,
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
