import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { dashboardApi } from '@/api/dashboard.api'

export function useAdminDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.admin,
    queryFn: async () => {
      const { data } = await dashboardApi.getAdminDashboard()
      return data.data
    },
  })
}

export function useLoanOfficerDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.loanOfficer,
    queryFn: async () => {
      const { data } = await dashboardApi.getLoanOfficerDashboard()
      return data.data
    },
  })
}
