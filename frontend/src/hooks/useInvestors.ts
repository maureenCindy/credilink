import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { investorsApi } from '@/api/investors.api'
import { queryKeys } from '@/lib/query-keys'

interface UseInvestorsParams {
  page?: number
  size?: number
  search?: string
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
      toast.success('Investor created successfully')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.message || 'Failed to create investor'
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
    },
  })
}
