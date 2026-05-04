import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Payment, FinanceDashboard } from '@/types/payment.types'
import type { RecordRepaymentRequest } from './loans.api'

export interface PaymentListParams {
  page?: number
  size?: number
  status?: string
  method?: string
  loanId?: string
  /** ISO calendar date (YYYY-MM-DD), inclusive lower bound on `paymentDate`. */
  dateFrom?: string
  /** ISO calendar date (YYYY-MM-DD), inclusive upper bound on `paymentDate`. */
  dateTo?: string
  search?: string
}

export const paymentsApi = {
  getAll: (params?: PaymentListParams) =>
    apiClient.get<PaginatedResponse<Payment>>('/payments', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Payment>>(`/payments/${id}`),

  getByLoan: (loanId: string) =>
    apiClient.get<ApiResponse<Payment[]>>(`/payments/loan/${loanId}`),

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

  /** Drop an uploaded-but-unattached proof file (orphan cleanup on Remove-before-submit). */
  deleteOrphanProof: (path: string) =>
    apiClient.delete<ApiResponse<null>>('/payments/upload-proof', { data: { path } }),

  downloadProof: (paymentId: string) =>
    apiClient.get<Blob>(`/payments/${paymentId}/proof/download`, {
      responseType: 'blob',
    }),

  getDashboard: () =>
    apiClient.get<ApiResponse<FinanceDashboard>>('/payments/dashboard'),
}
