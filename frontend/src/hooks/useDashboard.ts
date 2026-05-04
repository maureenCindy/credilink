import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { dashboardApi } from '@/api/dashboard.api'

/** Primary hook — unified dashboard with all metrics */
export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.unified,
    queryFn: async () => {
      const { data } = await dashboardApi.getUnifiedDashboard()
      return data.data
    },
    staleTime: 2 * 60_000,
    // Keep the previous payload visible while a portfolio switch refetches. Avoids skeleton
    // flashes when the user navigates back to the dashboard from a deep link.
    placeholderData: keepPreviousData,
  })
}

/**
 * Used by LoanPreviewCalculatorPage for portfolio impact calculations. Optional `enabled`
 * gate lets callers skip the fetch entirely when the user lacks aggregate-data access — the
 * 200KB admin payload isn't free.
 */
export function useAdminDashboard(opts: { enabled?: boolean } = {}) {
  const { enabled = true } = opts
  return useQuery({
    queryKey: queryKeys.dashboard.admin,
    queryFn: async () => {
      const { data } = await dashboardApi.getAdminDashboard()
      return data.data
    },
    enabled,
  })
}
