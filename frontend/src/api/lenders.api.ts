import apiClient from './client'
import type { ApiResponse, PaginatedResponse } from '@/types/api.types'
import type { Lender, NextOfKin, LenderLoanSummary } from '@/types/lender.types'
import type { InvestorPaymentMethod, PaymentInstructions } from '@/types/task.types'

interface GetLendersParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
}

export interface CreateLenderRequest {
  lenderType?: string
  firstName: string
  surname: string
  companyName?: string
  idNumber?: string
  email?: string
  phone?: string
  address?: string
  paymentInstructionReference?: string
  paymentInstructionNotes?: string
  nextOfKin?: UpdateNextOfKinRequest
  // Onboarding can ship payment methods inline so the wizard doesn't need a follow-up call.
  // Mirroring CreatePaymentMethodRequest with `isDefault` here matches what the backend
  // accepts on POST /lenders. Was `any[]` — now type-checked end-to-end.
  paymentMethods?: CreatePaymentMethodRequest[]
}

export interface UpdateLenderRequest {
  firstName?: string
  surname?: string
  companyName?: string
  email?: string
  phone?: string
  address?: string
  idNumber?: string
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
    apiClient.get<PaginatedResponse<Lender>>('/lenders', { params }),

  getById: (id: string) =>
    apiClient.get<ApiResponse<Lender>>(`/lenders/${id}`),

  create: (data: CreateLenderRequest) =>
    apiClient.post<ApiResponse<Lender>>('/lenders', data),

  update: (id: string, data: UpdateLenderRequest) =>
    apiClient.put<ApiResponse<Lender>>(`/lenders/${id}`, data),

  getNextOfKin: (lenderId: string) =>
    apiClient.get<ApiResponse<NextOfKin>>(`/lenders/${lenderId}/next-of-kin`),

  updateNextOfKin: (lenderId: string, data: UpdateNextOfKinRequest) =>
    apiClient.put<ApiResponse<NextOfKin>>(`/lenders/${lenderId}/next-of-kin`, data),

  getLenderLoans: (lenderId: string, params?: { page?: number; size?: number }) =>
    apiClient.get<PaginatedResponse<LenderLoanSummary>>(`/lenders/${lenderId}/loans`, { params }),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<void>>(`/lenders/${id}`),

  batchUpdateStatus: (data: { ids: string[]; status: string; remarks?: string }) =>
    apiClient.patch<ApiResponse<void>>('/lenders/batch/status', data),

  batchDelete: (ids: string[]) =>
    apiClient.delete<ApiResponse<void>>('/lenders/batch', { data: { ids } }),

  getStatusCounts: () =>
    apiClient.get<ApiResponse<Record<string, number>>>('/lenders/status-counts'),

  // Payment methods
  getPaymentMethods: (lenderId: string) =>
    apiClient.get<ApiResponse<InvestorPaymentMethod[]>>(`/lenders/${lenderId}/payment-methods`),

  createPaymentMethod: (lenderId: string, data: CreatePaymentMethodRequest) =>
    apiClient.post<ApiResponse<InvestorPaymentMethod>>(`/lenders/${lenderId}/payment-methods`, data),

  updatePaymentMethod: (lenderId: string, id: string, data: CreatePaymentMethodRequest) =>
    apiClient.put<ApiResponse<InvestorPaymentMethod>>(`/lenders/${lenderId}/payment-methods/${id}`, data),

  deletePaymentMethod: (lenderId: string, id: string) =>
    apiClient.delete<ApiResponse<void>>(`/lenders/${lenderId}/payment-methods/${id}`),

  // Payment instruction (parent: reference, notes)
  getPaymentInstruction: (lenderId: string) =>
    apiClient.get<ApiResponse<PaymentInstructions>>(`/lenders/${lenderId}/payment-instruction`),

  upsertPaymentInstruction: (lenderId: string, data: UpsertPaymentInstructionRequest) =>
    apiClient.put<ApiResponse<PaymentInstructions>>(`/lenders/${lenderId}/payment-instruction`, data),
}

export interface UpsertPaymentInstructionRequest {
  reference?: string | null
  notes?: string | null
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
