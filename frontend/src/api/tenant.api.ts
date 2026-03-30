import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { PlanUsage, Tenant } from '@/types/tenant.types'
import type { TagAnalysis } from '@/stores/onboarding.store'

export interface UpdateTenantPayload {
  name?: string
  slug?: string
  country?: string
  timezone?: string
  preferredCurrency?: string
  notificationChannel?: string
  dateFormat?: string
  numberFormat?: string
  agreementMode?: string
  allowExternalUpload?: boolean
  fiscalYearStartMonth?: number
  tagline?: string
  brandColor?: string
  logoUrl?: string
  // Account-level defaults
  taskReminderDaysBefore?: number
  defaultVerdictGreenMaxRate?: number
  defaultVerdictGreenMaxTenor?: number
  defaultVerdictAmberMaxRate?: number
  defaultVerdictAmberMaxTenor?: number
  defaultQuietHoursStart?: string
  defaultQuietHoursEnd?: string
  defaultMaxRemindersPerLoan?: number
}

export const tenantApi = {
  getCurrent: () =>
    apiClient.get<ApiResponse<Tenant>>('/tenants/me'),

  getUsage: () =>
    apiClient.get<ApiResponse<PlanUsage>>('/tenants/me/usage'),

  update: (data: UpdateTenantPayload) =>
    apiClient.patch<ApiResponse<Tenant>>('/tenants/me', data),

  uploadAgreementTemplate: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<ApiResponse<TagAnalysis>>('/tenants/me/agreement-template', formData, {
      headers: { 'Content-Type': undefined },
    })
  },

  downloadAgreementTemplate: () =>
    apiClient.get<Blob>('/tenants/me/agreement-template', { responseType: 'blob' }),
}
