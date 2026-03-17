import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Payment, RecordPaymentRequest, FinanceDashboard } from '@/types/payment.types'

interface PaymentListParams {
  page?: number
  size?: number
  status?: string
}

export const paymentsApi = {
  getAll: (params?: PaymentListParams) =>
    apiClient.get<PaginatedResponse<Payment>>('/payments', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Payment>>(`/payments/${id}`),

  getByLoan: (loanId: string) =>
    apiClient.get<ApiResponse<Payment[]>>(`/payments/loan/${loanId}`),

  record: (data: RecordPaymentRequest) =>
    apiClient.post<ApiResponse<Payment>>('/payments', data),

  approve: (id: string) =>
    apiClient.patch<ApiResponse<Payment>>(`/payments/${id}/approve`),

  reject: (id: string, reason: string) =>
    apiClient.patch<ApiResponse<Payment>>(`/payments/${id}/reject`, { reason }),

  uploadProof: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<ApiResponse<{ path: string }>>('/payments/upload-proof', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: [(data: FormData) => data],
    })
  },

  downloadProof: (paymentId: string) =>
    apiClient.get<Blob>(`/payments/${paymentId}/proof/download`, {
      responseType: 'blob',
    }),

  getDashboard: () =>
    apiClient.get<ApiResponse<FinanceDashboard>>('/payments/dashboard'),
}
