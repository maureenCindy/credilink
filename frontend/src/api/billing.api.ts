import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { SubscriptionPlanDetail, CheckoutResponse, BillingTransaction } from '@/types/billing.types'

export const billingApi = {
  getPlans: () =>
    apiClient.get<ApiResponse<SubscriptionPlanDetail[]>>('/billing/plans'),

  createCheckout: (data: { targetTier: string; currency: string }) =>
    apiClient.post<ApiResponse<CheckoutResponse>>('/billing/checkout', data),

  getTransactions: (params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<BillingTransaction>>('/billing/transactions', { params }),
}
