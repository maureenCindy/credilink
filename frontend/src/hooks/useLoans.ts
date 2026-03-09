import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { loansApi } from '@/api/loans.api'
import { queryKeys } from '@/lib/query-keys'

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
  const navigate = useNavigate()

  return useMutation({
    mutationFn: loansApi.create,
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.loans.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.admin })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.loanOfficer })
      toast.success('Loan created successfully')
      navigate(`/loans/${response.data.data.id}`)
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to create loan'
      toast.error(message)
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
      toast.success('Loan activated successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to activate loan'
      toast.error(message)
    },
  })
}

export function useRepayments(loanId: string) {
  return useQuery({
    queryKey: queryKeys.loans.repayments(loanId),
    queryFn: () => loansApi.getRepayments(loanId).then((res) => res.data),
    enabled: !!loanId,
  })
}
