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

export const loansApi = {
  getAll: (params?: LoanListParams) =>
    apiClient.get<PaginatedResponse<Loan>>('/loans', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Loan>>(`/loans/${id}`),

  create: (data: CreateLoanRequest) =>
    apiClient.post<ApiResponse<Loan>>('/loans', data),

  activate: (id: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/activate`),

  getRepayments: (loanId: string) =>
    apiClient.get<ApiResponse<RepaymentScheduleEntry[]>>(`/loans/${loanId}/repayments`),
}
