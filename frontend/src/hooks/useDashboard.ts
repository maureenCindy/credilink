import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { dashboardApi } from '@/api/dashboard.api'

/** Primary hook — unified dashboard with all metrics */
export function useDashboard(params?: { activityScope?: 'mine' | 'all' }) {
  const scope = params?.activityScope ?? 'mine'
  return useQuery({
    queryKey: [...queryKeys.dashboard.unified, scope],
    queryFn: async () => {
      const { data } = await dashboardApi.getUnifiedDashboard({ activityScope: scope })
      return data.data
    },
    staleTime: 2 * 60_000,
  })
}

/** Used by LoanPreviewCalculatorPage for portfolio impact calculations */
export function useAdminDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.admin,
    queryFn: async () => {
      const { data } = await dashboardApi.getAdminDashboard()
      return data.data
    },
  })
}
