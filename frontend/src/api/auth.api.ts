import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'

interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: import('@/types/auth.types').User
  tenant: import('@/types/auth.types').TenantInfo
}

interface SignupPayload {
  orgName: string
  email: string
  password: string
  firstName: string
  lastName: string
}

interface LoginPayload {
  email: string
  password: string
}

export const authApi = {
  signup: (data: SignupPayload) =>
    apiClient.post<ApiResponse<AuthResponse>>('/tenants/signup', data),

  login: (data: LoginPayload) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/login', data),

  refresh: (refreshToken: string) =>
    apiClient.post<ApiResponse<AuthResponse>>('/auth/refresh', { refreshToken }),

  logout: () =>
    apiClient.post('/auth/logout'),
}
