import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Task, CreateTaskRequest, UpdateTaskRequest, TaskSummary } from '@/types/task.types'

interface TaskListParams {
  page?: number
  size?: number
  status?: string
  assignedTo?: string
}

export const tasksApi = {
  getAll: (params?: TaskListParams) =>
    apiClient.get<PaginatedResponse<Task>>('/tasks', { params }),

  getMy: (params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<Task>>('/tasks/my', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Task>>(`/tasks/${id}`),

  getSummary: () =>
    apiClient.get<ApiResponse<TaskSummary>>('/tasks/summary'),

  create: (data: CreateTaskRequest) =>
    apiClient.post<ApiResponse<Task>>('/tasks', data),

  update: (id: string, data: UpdateTaskRequest) =>
    apiClient.put<ApiResponse<Task>>(`/tasks/${id}`, data),

  updateStatus: (id: string, status: string) =>
    apiClient.patch<ApiResponse<Task>>(`/tasks/${id}/status`, { status }),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/tasks/${id}`),

  claim: (id: string) =>
    apiClient.patch<ApiResponse<Task>>(`/tasks/${id}/claim`),
}
