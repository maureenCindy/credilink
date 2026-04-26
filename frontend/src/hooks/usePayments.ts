import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import type { RecordPaymentRequest } from '@/types/payment.types'
import { getErrorMessage } from '@/lib/api-error'

interface PaymentListParams {
  page?: number
  size?: number
  status?: string
  search?: string
}

export function usePayments(params?: PaymentListParams) {
  return useQuery({
    queryKey: queryKeys.payments.list(params as Record<string, unknown>),
    queryFn: () => paymentsApi.getAll(params).then((res) => res.data),
  })
}

export function usePaymentSummary() {
  return useQuery({
    queryKey: [...queryKeys.payments.all, 'summary'],
    queryFn: () => paymentsApi.getSummary().then((res) => res.data.data),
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
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to record payment'))
    },
  })
}

export function useEditRepayment(loanId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: import('@/api/loans.api').RecordRepaymentRequest }) =>
      paymentsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.repayments(loanId) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      toast.success('Repayment updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update repayment'))
    },
  })
}

export function useDeleteRepayment(loanId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => paymentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.repayments(loanId) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      toast.success('Repayment deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete repayment'))
    },
  })
}

export function useVerifyPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => paymentsApi.verify(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.finance })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Payment verified')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to verify payment'))
    },
  })
}

export function useDisputePayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      paymentsApi.dispute(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.finance })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
      toast.success('Payment disputed')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to dispute payment'))
    },
  })
}

export function useFinanceDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.finance,
    queryFn: () => paymentsApi.getDashboard().then((res) => res.data),
  })
}
