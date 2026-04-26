import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { ExchangeRate, CreateExchangeRateRequest, CurrencyLimits } from '@/types/exchange-rate.types'

export interface UpdateExchangeRateRequest {
  rate: number
  source?: string
}

export const exchangeRatesApi = {
  getAll: (params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<ExchangeRate>>('/exchange-rates', { params }),

  getLatest: (from: string, to: string) =>
    apiClient.get<ApiResponse<ExchangeRate>>('/exchange-rates/latest', { params: { from, to } }),

  create: (data: CreateExchangeRateRequest) =>
    apiClient.post<ApiResponse<ExchangeRate>>('/exchange-rates', data),

  update: (id: string, data: UpdateExchangeRateRequest) =>
    apiClient.put<ApiResponse<ExchangeRate>>(`/exchange-rates/${id}`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/exchange-rates/${id}`),

  getLimits: () =>
    apiClient.get<ApiResponse<CurrencyLimits>>('/exchange-rates/limits'),
}
