import apiClient from './client'
import type { ApiResponse, PaginatedResponse, PaginationParams } from '@/types/api.types'
import type { User, Role } from '@/types/auth.types'
import type { UserPermissions, PermissionMetadata } from '@/types/permissions.types'

interface InvitePayload {
  email: string
  firstName: string
  lastName: string
  role: Role
  staffGroupId?: string
}

interface AcceptInvitePayload {
  token: string
  firstName?: string
  lastName?: string
}

interface Setup2faResponse {
  secret: string
  qrCodeUri: string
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

  setup2fa: () =>
    apiClient.post<ApiResponse<Setup2faResponse>>('/users/2fa/setup'),

  verify2fa: (code: string) =>
    apiClient.post<ApiResponse<null>>('/users/2fa/verify', { code }),

  disable2fa: (code: string) =>
    apiClient.post<ApiResponse<null>>('/users/2fa/disable', { code }),

  removeFromGroup: (userIds: string[]) =>
    apiClient.patch<ApiResponse<{ removed: number }>>('/users/remove-from-group', { userIds }),

  disable: (id: string, reason?: string) =>
    apiClient.patch<ApiResponse<User>>(`/users/${id}/disable`, reason ? { reason } : {}),

  enable: (id: string) =>
    apiClient.patch<ApiResponse<User>>(`/users/${id}/enable`),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/users/${id}`),

  updateProfile: (data: { firstName?: string; lastName?: string; phone?: string; incomeCurrency?: string; monthlyIncome?: string; monthlyExpenses?: string; safeInstallmentRatio?: string }) =>
    apiClient.patch<ApiResponse<User>>('/users/me', data),

  getMyPermissions: () =>
    apiClient.get<ApiResponse<UserPermissions>>('/users/me/permissions'),

  getPermissionMetadata: () =>
    apiClient.get<ApiResponse<PermissionMetadata>>('/permissions/metadata'),
}
