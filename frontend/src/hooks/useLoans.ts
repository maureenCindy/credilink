import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { toast } from 'sonner'
import { loansApi, type LoanListParams } from '@/api/loans.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'

export function useLoans(params?: LoanListParams) {
  return useQuery({
    queryKey: queryKeys.loans.list(params as Record<string, unknown>),
    queryFn: () => loansApi.getAll(params).then((res) => res.data),
    // Keep the previous page visible while paginating/filtering — without this, every change
    // flashes the list to skeleton then back, which is jarring on a simple page change.
    placeholderData: keepPreviousData,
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
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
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

export function useUpdateDraftLoan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: import('@/api/loans.api').UpdateDraftLoanRequest }) =>
      loansApi.updateDraft(id, data),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loan.id] })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      toast.success('Draft updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update draft'))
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
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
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
    mutationFn: ({ id, dates }: { id: string; dates?: { disbursementDate: string; maturityDate: string } }) =>
      loansApi.activate(id, dates),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loan.id] })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      toast.success('Loan activated successfully')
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
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loan.id] })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loan.id) })
      toast.success('Agreement confirmed — loan activated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to confirm agreement'))
    },
  })
}

export function usePrepareAgreement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => loansApi.prepareAgreement(id),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.loan(loan.id) })
      toast.success('Agreement prepared')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to prepare agreement'))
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
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loan.id] })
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
    mutationFn: ({ id, reason, note, refinancedByLoanId }: { id: string; reason?: string; note?: string; refinancedByLoanId?: string }) =>
      loansApi.close(id, { reason, note, refinancedByLoanId }),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loan.id] })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      queryClient.invalidateQueries({ queryKey: queryKeys.lenders.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      toast.success('Loan closed')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to close loan'))
    },
  })
}

export function useReopenLoan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) => loansApi.reopen(id, note),
    onSuccess: (response) => {
      const loan = response.data.data
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loan.id) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loan.id] })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.statusCounts })
      toast.success('Loan re-opened')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to re-open loan'))
    },
  })
}


export function useRecordRepayment(loanId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: import('@/api/loans.api').RecordRepaymentRequest) =>
      loansApi.recordRepayment(loanId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.repayments(loanId) })
      queryClient.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      queryClient.invalidateQueries({ queryKey: [...queryKeys.payments.all, 'loan', loanId] })
      queryClient.invalidateQueries({ queryKey: queryKeys.payments.all })
      toast.success('Repayment recorded')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to record repayment'))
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

// ── Loan correspondence (comment thread) ──────────────────────────────────────────

export function useLoanComments(loanId: string) {
  return useQuery({
    queryKey: queryKeys.loans.comments(loanId),
    queryFn: () => loansApi.listComments(loanId).then((res) => res.data),
    enabled: !!loanId,
  })
}

export function useAddLoanComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ loanId, content }: { loanId: string; content: string }) =>
      loansApi.addComment(loanId, content),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.comments(vars.loanId) })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to add comment'))
    },
  })
}

export function useUpdateLoanComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ loanId, commentId, content }: { loanId: string; commentId: string; content: string }) =>
      loansApi.updateComment(loanId, commentId, content),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.comments(vars.loanId) })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update comment'))
    },
  })
}

export function useDeleteLoanComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ loanId, commentId }: { loanId: string; commentId: string }) =>
      loansApi.deleteComment(loanId, commentId),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.comments(vars.loanId) })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete comment'))
    },
  })
}
