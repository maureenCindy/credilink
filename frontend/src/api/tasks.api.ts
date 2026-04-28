import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Task, CreateTaskRequest, UpdateTaskRequest, ReassignTaskRequest, BulkReassignRequest, TaskSummary, TaskComment, TaskAttachment, TaskReminder, TaskActivityEntry } from '@/types/task.types'

export interface TaskListParams {
  page?: number
  size?: number
  status?: string
  priority?: string
  assignedTo?: string
  loanId?: string
  search?: string
  sort?: string
  parentOnly?: boolean
  category?: string
  /** When true, returns only tasks with no individual assignee (the claimable work pool). */
  unassigned?: boolean
  /** When true, returns only active tasks past their due date. */
  overdue?: boolean
}

export interface TaskPaymentMethodPayload {
  method: string
  label: string
  accountName?: string
  accountNumber?: string
  bankName?: string
  branchCode?: string
  mobileProvider?: string
  currency: string
  isDefault?: boolean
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

  getSubTasks: (taskId: string) =>
    apiClient.get<ApiResponse<Task[]>>(`/tasks/${taskId}/subtasks`),

  create: (data: CreateTaskRequest) =>
    apiClient.post<ApiResponse<Task>>('/tasks', data),

  update: (id: string, data: UpdateTaskRequest) =>
    apiClient.put<ApiResponse<Task>>(`/tasks/${id}`, data),

  updateStatus: (id: string, status: string, closureReason?: string, note?: string) =>
    apiClient.patch<ApiResponse<Task>>(`/tasks/${id}/status`, { status, closureReason, note }),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/tasks/${id}`),

  reassign: (id: string, data: ReassignTaskRequest) =>
    apiClient.patch<ApiResponse<Task>>(`/tasks/${id}/reassign`, data),

  claim: (id: string) =>
    apiClient.patch<ApiResponse<Task>>(`/tasks/${id}/claim`),

  // Comments
  getComments: (taskId: string) =>
    apiClient.get<ApiResponse<TaskComment[]>>(`/tasks/${taskId}/comments`),

  addComment: (taskId: string, data: { content: string }) =>
    apiClient.post<ApiResponse<TaskComment>>(`/tasks/${taskId}/comments`, data),

  updateComment: (taskId: string, commentId: string, data: { content: string }) =>
    apiClient.put<ApiResponse<TaskComment>>(`/tasks/${taskId}/comments/${commentId}`, data),

  deleteComment: (taskId: string, commentId: string) =>
    apiClient.delete<ApiResponse<null>>(`/tasks/${taskId}/comments/${commentId}`),

  // Attachments
  getAttachments: (taskId: string) =>
    apiClient.get<ApiResponse<TaskAttachment[]>>(`/tasks/${taskId}/attachments`),

  uploadAttachment: (taskId: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<ApiResponse<TaskAttachment>>(`/tasks/${taskId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: [(data: FormData) => data],
    })
  },

  downloadAttachment: (taskId: string, attachmentId: string) =>
    apiClient.get<Blob>(`/tasks/${taskId}/attachments/${attachmentId}/download`, {
      responseType: 'blob',
    }),

  deleteAttachment: (taskId: string, attachmentId: string) =>
    apiClient.delete<ApiResponse<null>>(`/tasks/${taskId}/attachments/${attachmentId}`),

  // Reminders
  sendReminder: (taskId: string) =>
    apiClient.post<ApiResponse<null>>(`/tasks/${taskId}/remind`),

  getReminders: (taskId: string) =>
    apiClient.get<ApiResponse<TaskReminder[]>>(`/tasks/${taskId}/reminders`),

  addReminder: (taskId: string, data: { scheduledAt: string; channel: string }) =>
    apiClient.post<ApiResponse<TaskReminder>>(`/tasks/${taskId}/reminders`, data),

  deleteReminder: (taskId: string, reminderId: string) =>
    apiClient.delete<ApiResponse<null>>(`/tasks/${taskId}/reminders/${reminderId}`),

  // Payment details (task-scoped — abstracts the lender resolution server-side)
  updatePaymentMethod: (taskId: string, data: TaskPaymentMethodPayload) =>
    apiClient.put<ApiResponse<unknown>>(`/tasks/${taskId}/payment-method`, data),

  // Bulk
  bulkReassign: (data: BulkReassignRequest) =>
    apiClient.patch<ApiResponse<{ reassigned: number }>>('/tasks/bulk-reassign', data),

  // Activity
  getActivity: (taskId: string, params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<TaskActivityEntry>>(`/tasks/${taskId}/activity`, { params }),

  // Export
  exportCsv: (params?: TaskListParams) =>
    apiClient.get<Blob>('/tasks/export', { params, responseType: 'blob' }),
}
