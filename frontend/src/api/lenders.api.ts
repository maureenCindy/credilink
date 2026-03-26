import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Lender, NextOfKin } from '@/types/lender.types'
import type { InvestorPaymentMethod } from '@/types/task.types'

interface GetLendersParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
}

export interface CreateLenderRequest {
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

export interface UpdateLenderRequest {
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

export const lendersApi = {
  getAll: (params?: GetLendersParams) =>
    apiClient.get<PaginatedResponse<Lender>>('/investors', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Lender>>(`/investors/${id}`),

  create: (data: CreateLenderRequest) =>
    apiClient.post<ApiResponse<Lender>>('/investors', data),

  update: (id: string, data: UpdateLenderRequest) =>
    apiClient.put<ApiResponse<Lender>>(`/investors/${id}`, data),

  getNextOfKin: (lenderId: string) =>
    apiClient.get<ApiResponse<NextOfKin>>(`/investors/${lenderId}/next-of-kin`),

  updateNextOfKin: (lenderId: string, data: UpdateNextOfKinRequest) =>
    apiClient.put<ApiResponse<NextOfKin>>(`/investors/${lenderId}/next-of-kin`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<void>>(`/investors/${id}`),

  batchUpdateStatus: (data: { ids: string[]; status: string; remarks?: string }) =>
    apiClient.patch<ApiResponse<void>>('/investors/batch/status', data),

  batchDelete: (ids: string[]) =>
    apiClient.delete<ApiResponse<void>>('/investors/batch', { data: { ids } }),

  getStatusCounts: () =>
    apiClient.get<ApiResponse<Record<string, number>>>('/investors/status-counts'),

  // Payment methods
  getPaymentMethods: (lenderId: string) =>
    apiClient.get<ApiResponse<InvestorPaymentMethod[]>>(`/investors/${lenderId}/payment-methods`),

  createPaymentMethod: (lenderId: string, data: CreatePaymentMethodRequest) =>
    apiClient.post<ApiResponse<InvestorPaymentMethod>>(`/investors/${lenderId}/payment-methods`, data),

  updatePaymentMethod: (lenderId: string, id: string, data: CreatePaymentMethodRequest) =>
    apiClient.put<ApiResponse<InvestorPaymentMethod>>(`/investors/${lenderId}/payment-methods/${id}`, data),

  deletePaymentMethod: (lenderId: string, id: string) =>
    apiClient.delete<ApiResponse<void>>(`/investors/${lenderId}/payment-methods/${id}`),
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
