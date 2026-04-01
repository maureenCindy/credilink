import { useQuery } from '@tanstack/react-query'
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
  })
}

// Legacy hooks — kept for any remaining references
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

export function useStaffDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard.staff,
    queryFn: async () => {
      const { data } = await dashboardApi.getStaffDashboard()
      return data.data
    },
  })
}

export function useCalendarEvents(start: string, end: string) {
  return useQuery({
    queryKey: queryKeys.dashboard.calendar(start, end),
    queryFn: async () => {
      const { data } = await dashboardApi.getCalendarEvents(start, end)
      return data.data.events
    },
    enabled: !!start && !!end,
  })
}
