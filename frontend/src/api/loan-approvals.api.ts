import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { LoanApprovalSummary } from '@/types/loan-approval.types'

export const loanApprovalsApi = {
  get: (loanId: string) =>
    apiClient.get<ApiResponse<LoanApprovalSummary>>(`/loans/${loanId}/approvals`),

  submit: (loanId: string) =>
    apiClient.post<ApiResponse<LoanApprovalSummary>>(`/loans/${loanId}/approvals/submit`),

  recall: (loanId: string) =>
    apiClient.delete<ApiResponse<LoanApprovalSummary>>(`/loans/${loanId}/approvals/submit`),

  approve: (loanId: string, comment?: string) =>
    apiClient.post<ApiResponse<LoanApprovalSummary>>(`/loans/${loanId}/approvals/approve`, { comment }),

  reject: (loanId: string, comment: string) =>
    apiClient.post<ApiResponse<LoanApprovalSummary>>(`/loans/${loanId}/approvals/reject`, { comment }),
}
