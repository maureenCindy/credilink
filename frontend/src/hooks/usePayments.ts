import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import type { RecordPaymentRequest } from '@/types/payment.types'

interface PaymentListParams {
  page?: number
  size?: number
  status?: string
}

export function usePayments(params?: PaymentListParams) {
  return useQuery({
    queryKey: queryKeys.payments.list(params as Record<string, unknown>),
    queryFn: () => paymentsApi.getAll(params).then((res) => res.data),
  })
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: [...queryKeys.payments.all, 'detail', id],
    queryFn: () => paymentsApi.getById(id).then((res) => res.data),
    enabled: !!id,
  })
}

export function usePaymentsByLoan(loanId: string) {
  return useQuery({
    queryKey: [...queryKeys.payments.all, 'loan', loanId],
    queryFn: () => paymentsApi.getByLoan(loanId).then((res) => res.data),
    enabled: !!loanId,
  })
}

export function useRecordPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: RecordPaymentRequest) => paymentsApi.record(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      toast.success('Payment recorded successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to record payment'
      toast.error(message)
    },
  })
}

export function useApprovePayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => paymentsApi.approve(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.finance })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Payment approved')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to approve payment'
      toast.error(message)
    },
  })
}

export function useRejectPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      paymentsApi.reject(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.finance })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Payment rejected')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to reject payment'
      toast.error(message)
    },
  })
}

export function useFinanceDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.finance,
    queryFn: () => paymentsApi.getDashboard().then((res) => res.data),
  })
}
