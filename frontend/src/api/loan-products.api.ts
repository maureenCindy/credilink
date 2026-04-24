import apiClient from './client'
import type { ApiResponse } from '@/types/api.types'
import type {
  LoanProduct, CreateLoanProductRequest, UpdateLoanProductRequest,
} from '@/types/loan-product.types'

export const loanProductsApi = {
  list: (portfolioId: string, active?: boolean) =>
    apiClient.get<ApiResponse<LoanProduct[]>>(`/portfolios/${portfolioId}/loan-products`, {
      params: active != null ? { active } : undefined,
    }),
  getById: (portfolioId: string, id: string) =>
    apiClient.get<ApiResponse<LoanProduct>>(`/portfolios/${portfolioId}/loan-products/${id}`),
  create: (portfolioId: string, data: CreateLoanProductRequest) =>
    apiClient.post<ApiResponse<LoanProduct>>(`/portfolios/${portfolioId}/loan-products`, data),
  update: (portfolioId: string, id: string, data: UpdateLoanProductRequest) =>
    apiClient.patch<ApiResponse<LoanProduct>>(`/portfolios/${portfolioId}/loan-products/${id}`, data),
  activate: (portfolioId: string, id: string) =>
    apiClient.patch<ApiResponse<LoanProduct>>(`/portfolios/${portfolioId}/loan-products/${id}/activate`),
  deactivate: (portfolioId: string, id: string) =>
    apiClient.patch<ApiResponse<LoanProduct>>(`/portfolios/${portfolioId}/loan-products/${id}/deactivate`),
  delete: (portfolioId: string, id: string) =>
    apiClient.delete<ApiResponse<null>>(`/portfolios/${portfolioId}/loan-products/${id}`),
}
