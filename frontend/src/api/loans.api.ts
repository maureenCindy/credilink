import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Loan, LoanComment, LoanExposure, RepaymentScheduleEntry } from '@/types/loan.types'

export interface CreateLoanRequest {
  lenderId: string
  loanProductId?: string
  principalAmount: number
  proceeds: number
  currency: string
  interestRate?: number
  interestModel?: string
  interestMethod?: string
  compoundingFrequency?: string
  rateFrequency?: string
  paymentFrequency?: string
  principalPaymentType?: string
  tenorMonths?: number
  repaymentPeriods?: number
  disbursementDate?: string
  assignedOfficerId?: string
  notes?: string
}

// Lender is editable on a draft (subject to backend approval-phase guards). Was previously
// `Omit<..., 'lenderId'>` when lender was treated as immutable; now optional like everything
// else, so the edit form can swap lenders before submission.
export type UpdateDraftLoanRequest = Partial<CreateLoanRequest>

export interface ActivateLoanRequest {
  disbursementDate: string
  maturityDate: string
}

export interface LoanListParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
  investorId?: string
  // ── Filter facets — all optional, server treats missing as "no filter". Each narrows the
  // result set; combined with AND server-side. UI binds to URL params so filters survive
  // refresh and can be shared.
  /** "SIMPLE" or "COMPOUND" — server translates to the matching legacy enum values. */
  interestMethod?: 'SIMPLE' | 'COMPOUND'
  paymentFrequency?: string
  lenderId?: string
  currency?: string
  minPrincipal?: number
  maxPrincipal?: number
  /** Forward-looking window: matches loans with maturityDate within today..today+N. */
  maturingWithinDays?: number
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

  updateDraft: (id: string, data: UpdateDraftLoanRequest) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}`, data),

  activate: (id: string, dates?: ActivateLoanRequest) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/activate`, dates),

  confirmAgreement: (id: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/confirm-agreement`),

  prepareAgreement: (id: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/prepare-agreement`),

  updateNotes: (id: string, notes: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/notes`, { notes }),

  close: (id: string, payload?: { reason?: string; note?: string; refinancedByLoanId?: string }) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/close`, payload),

  reopen: (id: string, note?: string) =>
    apiClient.patch<ApiResponse<Loan>>(`/loans/${id}/reopen`, note ? { note } : undefined),

  getStatement: (id: string) =>
    apiClient.get<Blob>(`/loans/${id}/statement`, { responseType: 'blob' }),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/loans/${id}`),

  getRepayments: (loanId: string) =>
    apiClient.get<ApiResponse<RepaymentScheduleEntry[]>>(`/loans/${loanId}/repayments`),

  getExposure: (loanId: string) =>
    apiClient.get<ApiResponse<LoanExposure>>(`/loans/${loanId}/exposure`),

  // Correspondence (loan comment thread). UI labels the surface "Correspondence" but the
  // code-side terminology stays "comment" because that's what the data shape and API actually
  // are — a chronological list of authored entries.
  listComments: (loanId: string) =>
    apiClient.get<ApiResponse<LoanComment[]>>(`/loans/${loanId}/comments`),
  addComment: (loanId: string, content: string) =>
    apiClient.post<ApiResponse<LoanComment>>(`/loans/${loanId}/comments`, { content }),
  updateComment: (loanId: string, commentId: string, content: string) =>
    apiClient.put<ApiResponse<LoanComment>>(`/loans/${loanId}/comments/${commentId}`, { content }),
  deleteComment: (loanId: string, commentId: string) =>
    apiClient.delete<ApiResponse<null>>(`/loans/${loanId}/comments/${commentId}`),

  preview: (data: LoanPreviewApiRequest) =>
    apiClient.post<ApiResponse<LoanPreviewApiResponse>>('/loans/preview', data),

  getStatusCounts: () =>
    apiClient.get<ApiResponse<Record<string, number>>>('/loans/status-counts'),

  recordRepayment: (loanId: string, data: RecordRepaymentRequest) =>
    apiClient.post<ApiResponse<unknown>>(`/loans/${loanId}/repayments`, data),
}

export interface RepaymentAllocationItem {
  repaymentScheduleId: string
  amount: number
}

export interface RecordRepaymentRequest {
  amount: number
  currency: string
  exchangeRate?: number
  paymentMethod: string
  paymentReference?: string
  paymentDate: string
  proofOfPaymentPath?: string
  allocations: RepaymentAllocationItem[]
}
