import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  lendersApi,
  type CreateLenderRequest,
  type UpdateLenderRequest,
  type UpdateNextOfKinRequest,
  type CreatePaymentMethodRequest,
  type UpsertPaymentInstructionRequest,
} from '@/api/lenders.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'

interface UseLendersParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
}

export function useLenders(params?: UseLendersParams) {
  return useQuery({
    queryKey: queryKeys.lenders.list(params as Record<string, unknown>),
    queryFn: () => lendersApi.getAll(params).then((res) => res.data),
  })
}

export function useLenderStatusCounts() {
  return useQuery({
    queryKey: queryKeys.lenders.statusCounts,
    queryFn: () => lendersApi.getStatusCounts().then((res) => res.data),
  })
}

export function useLender(id: string) {
  return useQuery({
    queryKey: queryKeys.lenders.detail(id),
    queryFn: () => lendersApi.getById(id).then((res) => res.data),
    enabled: !!id,
  })
}

export function useCreateLender() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateLenderRequest) =>
      lendersApi.create(data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.usage })
      toast.success('Lender created successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create lender'))
    },
  })
}

export function useUpdateLender(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateLenderRequest) =>
      lendersApi.update(id, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      toast.success('Lender updated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update lender'))
    },
  })
}

export function useNextOfKin(lenderId: string) {
  return useQuery({
    queryKey: [...queryKeys.lenders.detail(lenderId), 'next-of-kin'],
    queryFn: () => lendersApi.getNextOfKin(lenderId).then((res) => res.data),
    enabled: !!lenderId,
  })
}

export function useUpdateNextOfKin(lenderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateNextOfKinRequest) =>
      lendersApi.updateNextOfKin(lenderId, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...queryKeys.lenders.detail(lenderId), 'next-of-kin'],
      })
      toast.success('Next of kin updated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update next of kin'))
    },
  })
}

export function useLenderLoans(lenderId: string, page = 0, size = 10) {
  return useQuery({
    queryKey: [...queryKeys.lenders.detail(lenderId), 'loans', page, size],
    queryFn: () => lendersApi.getLenderLoans(lenderId, { page, size }).then((res) => res.data),
    enabled: !!lenderId,
  })
}

export function useDeleteLender() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => lendersApi.delete(id).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      toast.success('Lender deleted successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete lender'))
    },
  })
}

export function useBatchUpdateStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: { ids: string[]; status: string; remarks?: string }) =>
      lendersApi.batchUpdateStatus(data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.statusCounts })
      toast.success('Lender status updated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update status'))
    },
  })
}

export function useBatchDeleteLenders() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ids: string[]) => lendersApi.batchDelete(ids).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      toast.success('Lenders deleted successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete lenders'))
    },
  })
}

// ── Payment Methods ─────────────────────────────────────────────────

export function usePaymentMethods(lenderId: string) {
  return useQuery({
    queryKey: queryKeys.lenders.paymentMethods(lenderId),
    queryFn: () => lendersApi.getPaymentMethods(lenderId).then((res) => res.data),
    enabled: !!lenderId,
  })
}

export function useCreatePaymentMethod(lenderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreatePaymentMethodRequest) =>
      lendersApi.createPaymentMethod(lenderId, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.paymentMethods(lenderId) })
      toast.success('Payment method added')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to add payment method'))
    },
  })
}

export function useUpdatePaymentMethod(lenderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreatePaymentMethodRequest }) =>
      lendersApi.updatePaymentMethod(lenderId, id, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.paymentMethods(lenderId) })
      toast.success('Payment method updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update payment method'))
    },
  })
}

export function useDeletePaymentMethod(lenderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      lendersApi.deletePaymentMethod(lenderId, id).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.paymentMethods(lenderId) })
      toast.success('Payment method deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete payment method'))
    },
  })
}

// ── Payment Instruction (reference, notes) ──────────────────────────

export function usePaymentInstruction(lenderId: string) {
  return useQuery({
    queryKey: queryKeys.lenders.paymentInstruction(lenderId),
    queryFn: () => lendersApi.getPaymentInstruction(lenderId).then((res) => res.data),
    enabled: !!lenderId,
  })
}

export function useUpsertPaymentInstruction(lenderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpsertPaymentInstructionRequest) =>
      lendersApi.upsertPaymentInstruction(lenderId, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.paymentInstruction(lenderId) })
      toast.success('Payment instruction updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update payment instruction'))
    },
  })
}
