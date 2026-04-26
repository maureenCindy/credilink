import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { loanApprovalsApi } from '@/api/loan-approvals.api'
import { queryKeys } from '@/lib/query-keys'
import { getErrorMessage } from '@/lib/api-error'

export function useLoanApprovals(loanId: string) {
  return useQuery({
    queryKey: queryKeys.loans.approvals(loanId),
    queryFn: () => loanApprovalsApi.get(loanId).then((res) => res.data.data),
    enabled: !!loanId,
  })
}

export function useSubmitForApproval(loanId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => loanApprovalsApi.submit(loanId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.approvals(loanId) })
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      qc.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      toast.success('Submitted for approval')
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to submit')),
  })
}

export function useRecallSubmission(loanId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => loanApprovalsApi.recall(loanId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.approvals(loanId) })
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      qc.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      toast.success('Submission recalled')
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to recall')),
  })
}

export function useApproveLoan(loanId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (comment?: string) => loanApprovalsApi.approve(loanId, comment),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.approvals(loanId) })
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      qc.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      toast.success('Approved')
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to approve')),
  })
}

export function useRejectLoan(loanId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (comment: string) => loanApprovalsApi.reject(loanId, comment),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.loans.approvals(loanId) })
      qc.invalidateQueries({ queryKey: queryKeys.loans.detail(loanId) })
      qc.invalidateQueries({ queryKey: ['loan-activity', loanId] })
      toast.success('Rejected')
    },
    onError: (e) => toast.error(getErrorMessage(e, 'Failed to reject')),
  })
}
