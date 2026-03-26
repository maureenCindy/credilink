import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  investorsApi,
  type CreateInvestorRequest,
  type UpdateInvestorRequest,
  type UpdateNextOfKinRequest,
  type CreatePaymentMethodRequest,
} from '@/api/investors.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'

interface UseInvestorsParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
}

export function useInvestors(params?: UseInvestorsParams) {
  return useQuery({
    queryKey: queryKeys.investors.list(params as Record<string, unknown>),
    queryFn: () => investorsApi.getAll(params).then((res) => res.data),
  })
}

export function useInvestorStatusCounts() {
  return useQuery({
    queryKey: queryKeys.investors.statusCounts,
    queryFn: () => investorsApi.getStatusCounts().then((res) => res.data),
  })
}

export function useInvestor(id: string) {
  return useQuery({
    queryKey: queryKeys.investors.detail(id),
    queryFn: () => investorsApi.getById(id).then((res) => res.data),
    enabled: !!id,
  })
}

export function useCreateInvestor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateInvestorRequest) =>
      investorsApi.create(data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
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

export function useUpdateInvestor(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateInvestorRequest) =>
      investorsApi.update(id, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      toast.success('Lender updated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update lender'))
    },
  })
}

export function useNextOfKin(investorId: string) {
  return useQuery({
    queryKey: [...queryKeys.investors.detail(investorId), 'next-of-kin'],
    queryFn: () => investorsApi.getNextOfKin(investorId).then((res) => res.data),
    enabled: !!investorId,
  })
}

export function useUpdateNextOfKin(investorId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateNextOfKinRequest) =>
      investorsApi.updateNextOfKin(investorId, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...queryKeys.investors.detail(investorId), 'next-of-kin'],
      })
      toast.success('Next of kin updated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update next of kin'))
    },
  })
}

export function useDeleteInvestor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => investorsApi.delete(id).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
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
      investorsApi.batchUpdateStatus(data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.statusCounts })
      toast.success('Lender status updated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update status'))
    },
  })
}

export function useBatchDeleteInvestors() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (ids: string[]) => investorsApi.batchDelete(ids).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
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

export function usePaymentMethods(investorId: string) {
  return useQuery({
    queryKey: queryKeys.investors.paymentMethods(investorId),
    queryFn: () => investorsApi.getPaymentMethods(investorId).then((res) => res.data),
    enabled: !!investorId,
  })
}

export function useCreatePaymentMethod(investorId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreatePaymentMethodRequest) =>
      investorsApi.createPaymentMethod(investorId, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.paymentMethods(investorId) })
      toast.success('Payment method added')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to add payment method'))
    },
  })
}

export function useUpdatePaymentMethod(investorId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreatePaymentMethodRequest }) =>
      investorsApi.updatePaymentMethod(investorId, id, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.paymentMethods(investorId) })
      toast.success('Payment method updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update payment method'))
    },
  })
}

export function useDeletePaymentMethod(investorId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      investorsApi.deletePaymentMethod(investorId, id).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.paymentMethods(investorId) })
      toast.success('Payment method deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete payment method'))
    },
  })
}
