package com.credilink.config

import com.credilink.enums.DataSection
import com.credilink.enums.Role
import com.credilink.entity.Lender
import org.springframework.stereotype.Component

data class FieldDefinition(
    val fieldName: String,
    val columnHeader: String,
    val section: DataSection,
    val required: Boolean = false,
)

@Component
class LenderFieldAccessConfig {

    private val fieldDefinitions: List<FieldDefinition> = listOf(
        // PERSONAL_INFO
        FieldDefinition("lenderCode", "Lender Code", DataSection.PERSONAL_INFO),
        FieldDefinition("surname", "Surname", DataSection.PERSONAL_INFO, required = true),
        FieldDefinition("firstName", "First Name", DataSection.PERSONAL_INFO, required = true),
        FieldDefinition("idNumber", "ID Number", DataSection.PERSONAL_INFO),
        // CONTACT
        FieldDefinition("email", "Email", DataSection.CONTACT),
        FieldDefinition("phone", "Phone", DataSection.CONTACT),
        FieldDefinition("address", "Address", DataSection.CONTACT),
        // PREFERENCES
        FieldDefinition("preferredCurrency", "Preferred Currency", DataSection.PREFERENCES),
        FieldDefinition("notificationChannel", "Notification Channel", DataSection.PREFERENCES),
        // STATUS
        FieldDefinition("status", "Status", DataSection.STATUS),
        FieldDefinition("createdAt", "Created At", DataSection.STATUS),
    )

    private val roleAccess: Map<Role, Set<DataSection>> = mapOf(
        Role.OWNER to DataSection.entries.toSet(),
        Role.STAFF to setOf(DataSection.PERSONAL_INFO, DataSection.CONTACT, DataSection.PREFERENCES, DataSection.STATUS),
        Role.LENDER to setOf(DataSection.PERSONAL_INFO),
    )

    private val sectionLabels: Map<DataSection, String> = mapOf(
        DataSection.PERSONAL_INFO to "Personal Info",
        DataSection.CONTACT to "Contact Info",
        DataSection.BANKING to "Banking & Payment",
        DataSection.PREFERENCES to "Preferences",
        DataSection.STATUS to "Status",
    )

    fun getAllowedSections(role: Role): Set<DataSection> {
        return roleAccess[role] ?: emptySet()
    }

    fun getSectionLabel(section: DataSection): String {
        return sectionLabels[section] ?: section.name
    }

    fun getFieldsForSections(sections: Set<DataSection>): List<FieldDefinition> {
        return fieldDefinitions.filter { it.section in sections }
    }

    fun getAllFieldDefinitions(): List<FieldDefinition> = fieldDefinitions

    fun validateRequestedSections(role: Role, requestedSections: Set<DataSection>) {
        val allowed = getAllowedSections(role)
        val forbidden = requestedSections - allowed
        if (forbidden.isNotEmpty()) {
            throw org.springframework.security.access.AccessDeniedException(
                "Access denied to data sections: ${forbidden.joinToString { it.name }}"
            )
        }
    }

    fun getFieldValue(lender: Lender, fieldName: String): String? {
        return when (fieldName) {
            "lenderCode" -> lender.lenderCode
            "surname" -> lender.surname
            "firstName" -> lender.firstName
            "idNumber" -> lender.idNumber
            "email" -> lender.email
            "phone" -> lender.phone
            "address" -> lender.address
            "preferredCurrency" -> lender.preferredCurrency
            "notificationChannel" -> lender.notificationChannel
            "status" -> lender.status.name
            "createdAt" -> lender.createdAt?.toString()
            else -> null
        }
    }
}
