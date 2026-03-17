import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'

interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: import('@/types/auth.types').User
  tenant: import('@/types/auth.types').TenantInfo
}

interface TenantAccount {
  userId: string
  tenantId: string
  tenantName: string
  role: string
}

interface OtpRequestResponse {
  expiresInSeconds: number
  resendCooldownSeconds: number
  requiresTenantSelection: boolean
  tenants?: TenantAccount[]
}

interface SignupPayload {
  orgName: string
  email: string
  firstName: string
  lastName: string
}

export type { TenantAccount, OtpRequestResponse }

export const authApi = {
  requestOtp: (email: string) =>
    apiClient.post<ApiResponse<OtpRequestResponse>>('/auth/otp/request', { email }),

  verifyOtp: (email: string, code: string, tenantId?: string) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/otp/verify', { email, code, tenantId }),

  googleAuth: (idToken: string) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/google', { idToken }),

  signup: (data: SignupPayload) =>
    apiClient.post<ApiResponse<AuthResponse>>('/tenants/signup', data),

  refresh: () =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/refresh'),

  logout: () =>
    apiClient.post('/auth/logout'),
}
