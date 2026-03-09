package com.credilink.config

import com.credilink.enums.DataSection
import com.credilink.enums.Role
import com.credilink.entity.Investor
import org.springframework.stereotype.Component

data class FieldDefinition(
    val fieldName: String,
    val columnHeader: String,
    val section: DataSection,
    val required: Boolean = false,
)

@Component
class InvestorFieldAccessConfig {

    private val fieldDefinitions: List<FieldDefinition> = listOf(
        // PERSONAL_INFO
        FieldDefinition("investorCode", "Investor Code", DataSection.PERSONAL_INFO),
        FieldDefinition("surname", "Surname", DataSection.PERSONAL_INFO, required = true),
        FieldDefinition("firstName", "First Name", DataSection.PERSONAL_INFO, required = true),
        FieldDefinition("nationalId", "National ID", DataSection.PERSONAL_INFO),
        FieldDefinition("nationality", "Nationality", DataSection.PERSONAL_INFO),
        FieldDefinition("dateOfBirth", "Date of Birth", DataSection.PERSONAL_INFO),
        // CONTACT
        FieldDefinition("email", "Email", DataSection.CONTACT, required = true),
        FieldDefinition("phone", "Phone", DataSection.CONTACT, required = true),
        FieldDefinition("physicalAddress", "Physical Address", DataSection.CONTACT),
        // BANKING
        FieldDefinition("bankName", "Bank Name", DataSection.BANKING),
        FieldDefinition("bankAccountNumber", "Bank Account Number", DataSection.BANKING),
        FieldDefinition("bankBranchCode", "Bank Branch Code", DataSection.BANKING),
        FieldDefinition("taxId", "Tax ID", DataSection.BANKING),
        // PREFERENCES
        FieldDefinition("preferredCurrencies", "Preferred Currencies", DataSection.PREFERENCES),
        FieldDefinition("preferredChannels", "Preferred Channels", DataSection.PREFERENCES),
        // STATUS
        FieldDefinition("status", "Status", DataSection.STATUS),
        FieldDefinition("createdAt", "Created At", DataSection.STATUS),
    )

    private val roleAccess: Map<Role, Set<DataSection>> = mapOf(
        Role.OWNER to DataSection.entries.toSet(),
        Role.ADMIN to DataSection.entries.toSet(),
        Role.LOAN_OFFICER to setOf(DataSection.PERSONAL_INFO, DataSection.CONTACT, DataSection.PREFERENCES, DataSection.STATUS),
        Role.FINANCE to setOf(DataSection.PERSONAL_INFO, DataSection.BANKING, DataSection.STATUS),
        Role.INVESTOR to setOf(DataSection.PERSONAL_INFO),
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

    fun getFieldValue(investor: Investor, fieldName: String): String? {
        return when (fieldName) {
            "investorCode" -> investor.investorCode
            "surname" -> investor.surname
            "firstName" -> investor.firstName
            "nationalId" -> investor.nationalId
            "nationality" -> investor.nationality
            "dateOfBirth" -> investor.dateOfBirth?.toString()
            "email" -> investor.email
            "phone" -> investor.phone
            "physicalAddress" -> investor.physicalAddress
            "bankName" -> investor.bankName
            "bankAccountNumber" -> investor.bankAccountNumber
            "bankBranchCode" -> investor.bankBranchCode
            "taxId" -> investor.taxId
            "preferredCurrencies" -> investor.preferredCurrencies
            "preferredChannels" -> investor.preferredChannels
            "status" -> investor.status.name
            "createdAt" -> investor.createdAt?.toString()
            else -> null
        }
    }
}
