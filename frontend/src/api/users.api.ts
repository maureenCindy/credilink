import apiClient from './client'
import type { ApiResponse, PaginatedResponse, PaginationParams } from '@/types/api.types'
import type { User, Role } from '@/types/auth.types'

interface InvitePayload {
  email: string
  firstName: string
  lastName: string
  role: Role
}

interface AcceptInvitePayload {
  token: string
  password: string
}

export const usersApi = {
  getAll: (params?: PaginationParams) =>
    apiClient.get<PaginatedResponse<User>>('/users', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<User>>(`/users/${id}`),

  getMe: () =>
    apiClient.get<ApiResponse<User>>('/users/me'),

  invite: (data: InvitePayload) =>
    apiClient.post<ApiResponse<User>>('/users/invite', data),

  acceptInvite: (data: AcceptInvitePayload) =>
    apiClient.post<ApiResponse<User>>('/users/accept-invite', data),
}
