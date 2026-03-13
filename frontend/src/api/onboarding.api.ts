import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type {
  WorkspaceData,
  AgreementData,
  TagAnalysis,
  StaffGroup as OnboardingStaffGroup,
  Invitee,
} from '@/stores/onboarding.store'

export const onboardingApi = {
  saveWorkspace: (data: WorkspaceData) =>
    apiClient.post<ApiResponse<null>>('/onboarding/workspace', data),

  saveAgreement: (data: AgreementData) =>
    apiClient.post<ApiResponse<null>>('/onboarding/agreement', {
      agreementMode: data.agreementMode,
      allowExternalUpload: data.allowExternalUpload,
    }),

  analyzeTemplate: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<ApiResponse<TagAnalysis>>('/onboarding/agreement/analyze-template', formData, {
      headers: { 'Content-Type': undefined },
    })
  },

  uploadTemplate: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<ApiResponse<TagAnalysis>>('/onboarding/agreement/upload-template', formData, {
      headers: { 'Content-Type': undefined },
    })
  },

  saveStaffGroups: (groups: OnboardingStaffGroup[]) =>
    apiClient.post<ApiResponse<null>>('/onboarding/staff-groups', {
      groups: groups.map(g => ({
        name: g.name,
        description: g.description,
        colour: g.colour,
        isSystem: g.isSystem,
        featureAccess: g.featureAccess,
        fieldVisibility: g.fieldVisibility,
      })),
    }),

  sendInvitations: (invitees: Invitee[]) =>
    apiClient.post<ApiResponse<null>>('/onboarding/invite', {
      invitees: invitees.map(i => ({
        email: i.email,
        fullName: i.fullName,
        group: i.group,
      })),
    }),

  complete: () =>
    apiClient.post<ApiResponse<null>>('/onboarding/complete'),
}
