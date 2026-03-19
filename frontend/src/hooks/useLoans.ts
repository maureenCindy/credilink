import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { loansApi } from '@/api/loans.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'

interface LoanListParams {
  page?: number
  size?: number
  search?: string
  status?: string
  sort?: string
  investorId?: string
}

export function useLoans(params?: LoanListParams) {
  return useQuery({
    queryKey: queryKeys.loans.list(params as Record<string, unknown>),
    queryFn: () => loansApi.getAll(params).then((res) => res.data),
  })
}

export function useLoan(id: string) {
  return useQuery({
    queryKey: queryKeys.loans.detail(id),
    queryFn: () => loansApi.getById(id).then((res) => res.data),
    enabled: !!id,
  })
}

export function useCreateLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: loansApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.usage })
      toast.success('Loan created successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create loan'))
    },
  })
}

export function useDeleteLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => loansApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.usage })
      toast.success('Loan deleted successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete loan'))
    },
  })
}

export function useActivateLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => loansApi.activate(id),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      const isAwaiting = loan.status === 'AWAITING_AGREEMENT'
      toast.success(isAwaiting ? 'Loan awaiting signed agreement' : 'Loan activated successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to activate loan'))
    },
  })
}

export function useConfirmAgreement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => loansApi.confirmAgreement(id),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loan.id) })
      toast.success('Agreement confirmed — loan activated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to confirm agreement'))
    },
  })
}

export function useUpdateNotes() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) => loansApi.updateNotes(id, notes),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      toast.success('Notes saved')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to save notes'))
    },
  })
}

export function useCloseLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => loansApi.close(id),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.investors.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      toast.success('Loan closed successfully')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to close loan'))
    },
  })
}

export function useLoanStatusCounts() {
  return useQuery({
    queryKey: queryKeys.loans.statusCounts,
    queryFn: () => loansApi.getStatusCounts().then((res) => res.data),
  })
}

export function useRepayments(loanId: string) {
  return useQuery({
    queryKey: queryKeys.loans.repayments(loanId),
    queryFn: () => loansApi.getRepayments(loanId).then((res) => res.data),
    enabled: !!loanId,
  })
}
