import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { StaffGroup, CreateStaffGroupRequest, UpdateStaffGroupRequest } from '@/types/staff-group.types'

export const staffGroupsApi = {
  getAll: () =>
    apiClient.get<ApiResponse<StaffGroup[]>>('/staff-groups'),

  getById: (id: string) =>
    apiClient.get<ApiResponse<StaffGroup>>(`/staff-groups/${id}`),

  create: (data: CreateStaffGroupRequest) =>
    apiClient.post<ApiResponse<StaffGroup>>('/staff-groups', data),

  update: (id: string, data: UpdateStaffGroupRequest) =>
    apiClient.put<ApiResponse<StaffGroup>>(`/staff-groups/${id}`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/staff-groups/${id}`),
}
