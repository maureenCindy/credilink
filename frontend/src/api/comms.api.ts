import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { EmailConfig, SmsConfig, SaveEmailConfigRequest, SaveSmsConfigRequest } from '@/types/comms.types'

export const commsApi = {
  // Email
  getEmailConfig: () =>
    apiClient.get<ApiResponse<EmailConfig | null>>('/comms/email'),

  saveEmailConfig: (data: SaveEmailConfigRequest) =>
    apiClient.put<ApiResponse<EmailConfig>>('/comms/email', data),

  testEmailConfig: () =>
    apiClient.post<ApiResponse<boolean>>('/comms/email/test'),

  deleteEmailConfig: () =>
    apiClient.delete<ApiResponse<null>>('/comms/email'),

  // SMS
  getSmsConfig: () =>
    apiClient.get<ApiResponse<SmsConfig | null>>('/comms/sms'),

  saveSmsConfig: (data: SaveSmsConfigRequest) =>
    apiClient.put<ApiResponse<SmsConfig>>('/comms/sms', data),

  testSmsConfig: (phone: string) =>
    apiClient.post<ApiResponse<boolean>>(`/comms/sms/test?phone=${encodeURIComponent(phone)}`),

  deleteSmsConfig: () =>
    apiClient.delete<ApiResponse<null>>('/comms/sms'),
}
