import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { ExchangeRate, CreateExchangeRateRequest, CurrencyLimits } from '@/types/exchange-rate.types'

export const exchangeRatesApi = {
  getAll: (params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<ExchangeRate>>('/exchange-rates', { params }),

  getLatest: (from: string, to: string) =>
    apiClient.get<ApiResponse<ExchangeRate>>('/exchange-rates/latest', { params: { from, to } }),

  create: (data: CreateExchangeRateRequest) =>
    apiClient.post<ApiResponse<ExchangeRate>>('/exchange-rates', data),

  getLimits: () =>
    apiClient.get<ApiResponse<CurrencyLimits>>('/exchange-rates/limits'),
}
