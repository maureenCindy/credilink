import { format, startOfWeek, endOfWeek } from 'date-fns'
import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard, useCalendarEvents } from '@/hooks/useDashboard'
import { usePlanUsage } from '@/hooks/useTenant'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import GetStartedPage from './GetStartedPage'
import { DashboardCalendar } from './components/calendar'
import { TodaysFocus } from './components/staff/TodaysFocus'
import { RecentActivityFeed } from './components/staff/RecentActivityFeed'

export default function AdminDashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: usage, isLoading: usageLoading } = usePlanUsage()
  const { isLoading, isError } = useAdminDashboard()

  const today = new Date()
  const calStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const calEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const { data: calendarEvents } = useCalendarEvents(calStart, calEnd)

  if (isLoading || usageLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const hasInvestors = (usage?.currentInvestors ?? 0) > 0
  const hasLoans = (usage?.currentLoans ?? 0) > 0
  const hasActiveLoans = (usage?.activeLoans ?? 0) > 0
  if (!hasInvestors || !hasLoans || !hasActiveLoans) {
    return <GetStartedPage hasInvestors={hasInvestors} hasLoans={hasLoans} hasActiveLoans={hasActiveLoans} />
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {user?.firstName}.</p>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard data. Please try again later.
        </div>
      </div>
    )
  }

  return (
    <div>
      <DashboardCalendar />
      <div className="grid gap-0 border-t lg:grid-cols-12">
        <div className="lg:col-span-8 lg:border-r border-b lg:border-b-0">
          <RecentActivityFeed />
        </div>
        <div className="lg:col-span-4">
          <TodaysFocus events={calendarEvents ?? {}} tenantWide flush />
        </div>
      </div>
    </div>
  )
}
