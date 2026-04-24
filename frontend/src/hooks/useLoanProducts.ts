import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { queryKeys } from '@/lib/query-keys'
import { loanProductsApi } from '@/api/loan-products.api'
import type { CreateLoanProductRequest, UpdateLoanProductRequest } from '@/types/loan-product.types'

export function useLoanProducts(portfolioId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.loanProducts.list(portfolioId ?? ''),
    queryFn: () => loanProductsApi.list(portfolioId!).then((r) => r.data.data),
    enabled: !!portfolioId,
  })
}

export function useActiveLoanProducts(portfolioId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.loanProducts.active(portfolioId ?? ''),
    queryFn: () => loanProductsApi.list(portfolioId!, true).then((r) => r.data.data),
    enabled: !!portfolioId,
  })
}

export function useCreateLoanProduct(portfolioId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateLoanProductRequest) => loanProductsApi.create(portfolioId, data).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loanProducts.all }); toast.success('Loan product created') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create loan product'),
  })
}

export function useUpdateLoanProduct(portfolioId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLoanProductRequest }) => loanProductsApi.update(portfolioId, id, data).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loanProducts.all }); toast.success('Loan product updated') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update loan product'),
  })
}

export function useActivateLoanProduct(portfolioId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => loanProductsApi.activate(portfolioId, id).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loanProducts.all }); toast.success('Loan product activated') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to activate'),
  })
}

export function useDeactivateLoanProduct(portfolioId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => loanProductsApi.deactivate(portfolioId, id).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loanProducts.all }); toast.success('Loan product deactivated') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to deactivate'),
  })
}

export function useDeleteLoanProduct(portfolioId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => loanProductsApi.delete(portfolioId, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.loanProducts.all }); toast.success('Loan product deleted') },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to delete loan product'),
  })
}
