import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { KycDocumentResponse, LoanDocumentResponse } from '@/types/document.types'

function multipartConfig() {
  return {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    transformRequest: [(data: FormData) => data],
  }
}

export const documentsApi = {
  // ── KYC Documents ──────────────────────────────────────────────────

  uploadKycDocument: (investorId: string, file: File, documentType: string) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('documentType', documentType)
    return apiClient.post<ApiResponse<KycDocumentResponse>>(
      `/documents/kyc/${investorId}`,
      formData,
      multipartConfig(),
    )
  },

  getKycDocuments: (investorId: string) =>
    apiClient.get<ApiResponse<KycDocumentResponse[]>>(`/documents/kyc/${investorId}`),

  downloadKycDocument: (investorId: string, documentId: string) =>
    apiClient.get<Blob>(`/documents/kyc/${investorId}/${documentId}/download`, {
      responseType: 'blob',
    }),

  deleteKycDocument: (documentId: string) =>
    apiClient.delete<ApiResponse<void>>(`/documents/kyc/${documentId}`),

  // ── Loan Documents ─────────────────────────────────────────────────

  uploadLoanDocument: (loanId: string, file: File, documentType: string) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('documentType', documentType)
    return apiClient.post<ApiResponse<LoanDocumentResponse>>(
      `/documents/loan/${loanId}`,
      formData,
      multipartConfig(),
    )
  },

  getLoanDocuments: (loanId: string) =>
    apiClient.get<ApiResponse<LoanDocumentResponse[]>>(`/documents/loan/${loanId}`),

  downloadLoanDocument: (loanId: string, documentId: string) =>
    apiClient.get<Blob>(`/documents/loan/${loanId}/${documentId}/download`, {
      responseType: 'blob',
    }),

  deleteLoanDocument: (documentId: string) =>
    apiClient.delete<ApiResponse<void>>(`/documents/loan/${documentId}`),
}
