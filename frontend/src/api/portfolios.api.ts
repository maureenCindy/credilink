import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type { Portfolio } from '@/stores/portfolio.store'

// Mirrors backend `CreatePortfolioRequest` (PortfolioController.kt). Stays a strict subset of
// what the controller accepts so callers can pass any combination without a server-side
// validation surprise. Only `name` is genuinely required at this layer; everything else has
// a backend default.
export interface CreatePortfolioPayload {
  name: string
  description?: string
  defaultCurrency?: string
  timezone?: string
  fiscalYearStartMonth?: number
  dateFormat?: string
  incomeAllocationRatio?: number
  expenseAllocationRatio?: number
  portfolioType?: string
  /** Optional. Drives the loan-calculator verdict — rates above this show as "high cost". */
  benchmarkRate?: number
}

interface UpdatePortfolioPayload {
  name?: string
  description?: string
  defaultCurrency?: string
  timezone?: string
  fiscalYearStartMonth?: number
  dateFormat?: string
  brandColor?: string
  logoUrl?: string
}

interface PortfolioRole {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Record<string, unknown>
}

interface LoginDestination {
  path: string
}

export interface ApproverPoolRole {
  name: string
  memberCount: number
}

export interface ApproverPool {
  roles: ApproverPoolRole[]
  ownerEligible: boolean
}

export const portfoliosApi = {
  list: () =>
    apiClient.get<ApiResponse<Portfolio[]>>('/portfolios'),

  create: (data: CreatePortfolioPayload) =>
    apiClient.post<ApiResponse<Portfolio>>('/portfolios', data),

  get: (id: string) =>
    apiClient.get<ApiResponse<Portfolio>>(`/portfolios/${id}`),

  update: (id: string, data: UpdatePortfolioPayload) =>
    apiClient.put<ApiResponse<Portfolio>>(`/portfolios/${id}`, data),

  archive: (id: string) =>
    apiClient.post<ApiResponse<Portfolio>>(`/portfolios/${id}/archive`),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/portfolios/${id}`),

  getLoginDestination: () =>
    apiClient.get<ApiResponse<LoginDestination>>('/portfolios/login-destination'),

  // Settings
  updateBranding: (id: string, data: { brandColor?: string; logoUrl?: string }) =>
    apiClient.post<ApiResponse<null>>(`/portfolios/${id}/setup/branding`, data),

  updateAgreement: (id: string, data: { agreementMode: string; templatePath?: string }) =>
    apiClient.post<ApiResponse<null>>(`/portfolios/${id}/setup/agreement`, data),

  // Roles
  listRoles: (id: string) =>
    apiClient.get<ApiResponse<PortfolioRole[]>>(`/portfolios/${id}/roles`),

  createRole: (id: string, data: { name: string; description?: string; permissions?: Record<string, unknown> }) =>
    apiClient.post<ApiResponse<PortfolioRole>>(`/portfolios/${id}/roles`, data),

  deleteRole: (portfolioId: string, roleId: string) =>
    apiClient.delete<ApiResponse<null>>(`/portfolios/${portfolioId}/roles/${roleId}`),

  // Loan movement
  moveLoan: (portfolioId: string, loanId: string, toPortfolioId: string, reason?: string) =>
    apiClient.post<ApiResponse<null>>(`/portfolios/${portfolioId}/loans/${loanId}/move`, { toPortfolioId, reason }),

  // Approval workflow
  getApproverPool: (id: string) =>
    apiClient.get<ApiResponse<ApproverPool>>(`/portfolios/${id}/approver-pool`),
}
