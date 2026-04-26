import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Payment, RecordPaymentRequest, FinanceDashboard } from '@/types/payment.types'
import type { RecordRepaymentRequest } from './loans.api'

interface PaymentListParams {
  page?: number
  size?: number
  status?: string
  search?: string
}

export interface PaymentSummary {
  totalPaid: string
  paidThisMonth: string
  count: number
}

export const paymentsApi = {
  getAll: (params?: PaymentListParams) =>
    apiClient.get<PaginatedResponse<Payment>>('/payments', { params }),

  getSummary: () =>
    apiClient.get<ApiResponse<PaymentSummary>>('/payments/summary'),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Payment>>(`/payments/${id}`),

  getByLoan: (loanId: string) =>
    apiClient.get<ApiResponse<Payment[]>>(`/payments/loan/${loanId}`),

  record: (data: RecordPaymentRequest) =>
    apiClient.post<ApiResponse<Payment>>('/payments', data),

  update: (id: string, data: RecordRepaymentRequest) =>
    apiClient.put<ApiResponse<Payment>>(`/payments/${id}`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/payments/${id}`),

  verify: (id: string) =>
    apiClient.patch<ApiResponse<Payment>>(`/payments/${id}/verify`),

  dispute: (id: string, reason: string) =>
    apiClient.patch<ApiResponse<Payment>>(`/payments/${id}/dispute`, { reason }),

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
