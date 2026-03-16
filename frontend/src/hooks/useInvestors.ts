import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { investorsApi, type CreatePaymentMethodRequest } from '@/api/investors.api'
import { queryKeys } from '@/lib/query-keys'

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
    mutationFn: (data: Parameters<typeof investorsApi.create>[0]) =>
      investorsApi.create(data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.usage })
      toast.success('Investor created successfully')
    },
    onError: (error: any) => {
      console.error('Create investor error:', error?.response?.status, error?.response?.data ?? error?.message)
      const message = error?.response?.data?.message || error?.message || 'Failed to create investor'
      toast.error(message)
    },
  })
}

export function useUpdateInvestor(id: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: Parameters<typeof investorsApi.update>[1]) =>
      investorsApi.update(id, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      toast.success('Investor updated successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to update investor'
      toast.error(message)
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
    mutationFn: (data: Parameters<typeof investorsApi.updateNextOfKin>[1]) =>
      investorsApi.updateNextOfKin(investorId, data).then((res) => res.data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...queryKeys.investors.detail(investorId), 'next-of-kin'],
      })
      toast.success('Next of kin updated successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to update next of kin'
      toast.error(message)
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
      toast.success('Investor deleted successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to delete investor'
      toast.error(message)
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
      toast.success('Investor status updated successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to update status'
      toast.error(message)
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
      toast.success('Investors deleted successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to delete investors'
      toast.error(message)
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
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to add payment method')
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
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to update payment method')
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
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || 'Failed to delete payment method')
    },
  })
}
