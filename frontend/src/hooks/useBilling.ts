import { useMutation, useQuery } from '@tanstack/react-query'
import { billingApi } from '@/api/billing.api'
import { queryKeys } from '@/lib/query-keys'
import { toast } from 'sonner'
import { getErrorMessage } from '@/lib/api-error'

export function useBillingPlans() {
  return useQuery({
    queryKey: queryKeys.billing.plans,
    queryFn: () => billingApi.getPlans().then((res) => res.data.data),
  })
}

export function useBillingTransactions(page = 0) {
  return useQuery({
    queryKey: queryKeys.billing.transactions(page),
    queryFn: () => billingApi.getTransactions({ page, size: 10 }).then((res) => res.data),
  })
}

export function useCreateCheckout() {
  return useMutation({
    mutationFn: billingApi.createCheckout,
    onSuccess: (res) => {
      const { redirectUrl } = res.data.data
      window.location.href = redirectUrl
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Failed to create checkout'))
    },
  })
}
