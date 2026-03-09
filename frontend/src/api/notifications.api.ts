import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Notification } from '@/types/notification.types'

interface UnreadCountResponse {
  count: number
}

export const notificationsApi = {
  getAll: (params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<Notification>>('/notifications', { params }),

  getUnreadCount: () =>
    apiClient.get<ApiResponse<UnreadCountResponse>>('/notifications/unread-count'),

  markAsRead: (id: string) =>
    apiClient.patch<ApiResponse<Notification>>(`/notifications/${id}/read`),

  markAllAsRead: () =>
    apiClient.patch<ApiResponse<null>>('/notifications/read-all'),
}
