import axios from 'axios'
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

/**
 * IAM base URL for auth endpoints.
 * OTP request stays on RepayIntel's API; verify/refresh/logout go through IAM.
 */
const IAM_BASE = `${import.meta.env.VITE_API_URL || ''}/api/iam/v1`

export const authApi = {
  /** OTP request stays on RepayIntel endpoint (generates and sends OTP) */
  requestOtp: (email: string) =>
    apiClient.post<ApiResponse<OtpRequestResponse>>('/auth/otp/request', { email }),

  /** OTP verify goes through IAM auth login with provider=otp */
  verifyOtp: (email: string, code: string, _tenantId?: string) =>
    axios.post<AuthResponse>(`${IAM_BASE}/auth/login`, {
      email,
      password: code,
      provider: 'otp',
    }, { withCredentials: true }),

  googleAuth: (idToken: string) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/google', { idToken }),

  signup: (data: SignupPayload) =>
    apiClient.post<ApiResponse<AuthResponse>>('/tenants/signup', data),

  refresh: () =>
    axios.post<AuthResponse>(`${IAM_BASE}/auth/refresh`, {}, { withCredentials: true }),

  logout: () =>
    axios.post(`${IAM_BASE}/auth/logout`, {}, { withCredentials: true }).catch(() => {}),
}
