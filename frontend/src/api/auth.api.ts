import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'

interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: import('@/types/auth.types').User
  tenant: import('@/types/auth.types').TenantInfo
  onboardingCompleted?: boolean
}

interface SignupPayload {
  orgName: string
  email: string
  firstName: string
  lastName: string
}

export const authApi = {
  requestOtp: (email: string) =>
    apiClient.post<ApiResponse<{ expiresInSeconds: number; resendCooldownSeconds: number }>>('/auth/otp/request', { email }),

  verifyOtp: (email: string, code: string) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/otp/verify', { email, code }),

  googleAuth: (idToken: string) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/google', { idToken }),

  signup: (data: SignupPayload) =>
    apiClient.post<ApiResponse<AuthResponse>>('/tenants/signup', data),

  refresh: () =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/refresh'),

  logout: () =>
    apiClient.post('/auth/logout'),
}
