import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { exchangeRatesApi, type UpdateExchangeRateRequest } from '@/api/exchange-rates.api'
import type { CreateExchangeRateRequest } from '@/types/exchange-rate.types'
import { getErrorMessage } from '@/lib/api-error'

const KEYS = {
  all: ['exchange-rates'] as const,
  list: (page?: number) => [...KEYS.all, 'list', page] as const,
  limits: ['exchange-rates', 'limits'] as const,
}

export function useExchangeRates(params?: { page?: number; size?: number }) {
  return useQuery({
    queryKey: KEYS.list(params?.page),
    queryFn: () => exchangeRatesApi.getAll(params).then((res) => res.data),
  })
}

export function useCurrencyLimits() {
  return useQuery({
    queryKey: KEYS.limits,
    queryFn: () => exchangeRatesApi.getLimits().then((res) => res.data),
  })
}

export function useCreateExchangeRate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateExchangeRateRequest) => exchangeRatesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEYS.all })
      queryClient.invalidateQueries({ queryKey: KEYS.limits })
      queryClient.invalidateQueries({ queryKey: ['exchange-rate'] })
      queryClient.invalidateQueries({ queryKey: ['affordability'] })
      toast.success('Exchange rate created')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create exchange rate'))
    },
  })
}

export function useUpdateExchangeRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateExchangeRateRequest }) =>
      exchangeRatesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['exchange-rate'] })
      queryClient.invalidateQueries({ queryKey: ['affordability'] })
      toast.success('Exchange rate updated')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to update exchange rate'))
    },
  })
}

export function useDeleteExchangeRate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => exchangeRatesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEYS.all })
      queryClient.invalidateQueries({ queryKey: KEYS.limits })
      queryClient.invalidateQueries({ queryKey: ['exchange-rate'] })
      queryClient.invalidateQueries({ queryKey: ['affordability'] })
      toast.success('Exchange rate deleted')
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to delete exchange rate'))
    },
  })
}
