import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Investor, NextOfKin } from '@/types/investor.types'
import type { InvestorPaymentMethod } from '@/types/task.types'

interface GetInvestorsParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
}

export interface CreateInvestorRequest {
  firstName: string
  surname: string
  email: string
  phone: string
  nationalId: string
  physicalAddress?: string
  preferredCurrencies: string[]
  preferredChannels: string[]
  bankName?: string
  bankAccountNumber?: string
  bankBranchCode?: string
  taxId?: string
  nextOfKin: UpdateNextOfKinRequest
}

export interface UpdateInvestorRequest {
  email: string
  phone: string
  physicalAddress?: string
  preferredCurrencies: string[]
  preferredChannels: string[]
  bankName?: string
  bankAccountNumber?: string
  bankBranchCode?: string
  taxId?: string
}

export interface UpdateNextOfKinRequest {
  fullName: string
  relationship: string
  phone: string
  email?: string
  physicalAddress?: string
}

export const investorsApi = {
  getAll: (params?: GetInvestorsParams) =>
    apiClient.get<PaginatedResponse<Investor>>('/investors', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Investor>>(`/investors/${id}`),

  create: (data: CreateInvestorRequest) =>
    apiClient.post<ApiResponse<Investor>>('/investors', data),

  update: (id: string, data: UpdateInvestorRequest) =>
    apiClient.put<ApiResponse<Investor>>(`/investors/${id}`, data),

  getNextOfKin: (investorId: string) =>
    apiClient.get<ApiResponse<NextOfKin>>(`/investors/${investorId}/next-of-kin`),

  updateNextOfKin: (investorId: string, data: UpdateNextOfKinRequest) =>
    apiClient.put<ApiResponse<NextOfKin>>(`/investors/${investorId}/next-of-kin`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<void>>(`/investors/${id}`),

  batchUpdateStatus: (data: { ids: string[]; status: string; remarks?: string }) =>
    apiClient.patch<ApiResponse<void>>('/investors/batch/status', data),

  batchDelete: (ids: string[]) =>
    apiClient.delete<ApiResponse<void>>('/investors/batch', { data: { ids } }),

  getStatusCounts: () =>
    apiClient.get<ApiResponse<Record<string, number>>>('/investors/status-counts'),

  // Payment methods
  getPaymentMethods: (investorId: string) =>
    apiClient.get<ApiResponse<InvestorPaymentMethod[]>>(`/investors/${investorId}/payment-methods`),

  createPaymentMethod: (investorId: string, data: CreatePaymentMethodRequest) =>
    apiClient.post<ApiResponse<InvestorPaymentMethod>>(`/investors/${investorId}/payment-methods`, data),

  updatePaymentMethod: (investorId: string, id: string, data: CreatePaymentMethodRequest) =>
    apiClient.put<ApiResponse<InvestorPaymentMethod>>(`/investors/${investorId}/payment-methods/${id}`, data),

  deletePaymentMethod: (investorId: string, id: string) =>
    apiClient.delete<ApiResponse<void>>(`/investors/${investorId}/payment-methods/${id}`),
}

export interface CreatePaymentMethodRequest {
  method: string
  label: string
  accountName?: string
  accountNumber?: string
  bankName?: string
  branchCode?: string
  mobileProvider?: string
  currency?: string
  isDefault?: boolean
}
