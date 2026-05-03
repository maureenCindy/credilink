package com.credilink.messaging

/**
 * Carries tenant branding through the email rendering pipeline.
 * Pass null for platform-level emails to use RepayIntel defaults.
 */
data class TenantBranding(
    val orgName: String,
    val brandColor: String = "#18181b",
    val logoUrl: String? = null
) {
    companion object {
        val PLATFORM = TenantBranding(orgName = "RepayIntel", brandColor = "#1A4FBB")
    }
}
