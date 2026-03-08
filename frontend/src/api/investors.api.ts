import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Investor, NextOfKin } from '@/types/investor.types'

interface GetInvestorsParams {
  page?: number
  size?: number
  search?: string
}

export interface CreateInvestorRequest {
  firstName: string
  lastName: string
  email: string
  phone: string
  idNumber: string
  physicalAddress?: string
  city?: string
  country?: string
  currency?: string
  bankName?: string
  bankAccountNumber?: string
  bankBranchCode?: string
  taxId?: string
  nextOfKin: UpdateNextOfKinRequest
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

  getNextOfKin: (investorId: string) =>
    apiClient.get<ApiResponse<NextOfKin>>(`/investors/${investorId}/next-of-kin`),

  updateNextOfKin: (investorId: string, data: UpdateNextOfKinRequest) =>
    apiClient.put<ApiResponse<NextOfKin>>(`/investors/${investorId}/next-of-kin`, data),
}
