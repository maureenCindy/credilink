import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Loan, RepaymentScheduleEntry } from '@/types/loan.types'

export interface CreateLoanRequest {
  investorId: string
  principalAmount: number
  proceeds: number
  currency: string
  interestRate: number
  interestModel: string
  repaymentPeriods: number
  disbursementDate: string
  maturityDate: string
  assignedOfficerId?: string
  notes?: string
}

interface LoanListParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
  investorId?: string
}

export interface LoanPreviewApiRequest {
  interestModel: string
  principal: number
  annualNominalRate: number
  disbursementDate: string
  maturityDate: string
  repaymentPeriods: number
  currency?: string
}

export interface LoanPreviewApiResponse {
  loanCost: {
    principal: number
    totalInterest: number
    interestAsPctOfPrincipal: number
    maturityAmount: number
    monthlyRepayment: number
    effectiveAnnualRate: number
    tenorMonths: number
    tenorDays: number
  }
  repaymentSchedule: Array<{
    periodNumber: number
    dueDate: string
    amountDue: number
    outstandingBalance: number
    isFinalPeriod: boolean
  }>
  portfolioImpact: {
    existingPrincipal: number
    newTotalPrincipal: number
    existingBlendedRate: number
    newBlendedRate: number
    existingTotalInterest: number
    newTotalInterest: number
    loanCountBefore: number
    loanCountAfter: number
  }
}

export const loansApi = {
  getAll: (params?: LoanListParams) =>
    apiClient.get<PaginatedResponse<Loan>>('/loans', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Loan>>(`/loans/${id}`),

  create: (data: CreateLoanRequest) =>
    apiClient.post<ApiResponse<Loan>>('/loans', data),

  activate: (id: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/activate`),

  confirmAgreement: (id: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/confirm-agreement`),

  updateNotes: (id: string, notes: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/notes`, { notes }),

  close: (id: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/close`),

  getStatement: (id: string) =>
    apiClient.get<Blob>(`/loans/${id}/statement`, { responseType: 'blob' }),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/loans/${id}`),

  getRepayments: (loanId: string) =>
    apiClient.get<ApiResponse<RepaymentScheduleEntry[]>>(`/loans/${loanId}/repayments`),

  preview: (data: LoanPreviewApiRequest) =>
    apiClient.post<ApiResponse<LoanPreviewApiResponse>>('/loans/preview', data),

  getStatusCounts: () =>
    apiClient.get<ApiResponse<Record<string, number>>>('/loans/status-counts'),
}
