import { format, startOfWeek, endOfWeek } from 'date-fns'
import { useAuthStore } from '@/stores/auth.store'
import { useAdminDashboard, useCalendarEvents } from '@/hooks/useDashboard'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { SampleDataBanner } from '@/components/portfolio/SampleDataBanner'
import { DashboardCalendar } from './components/calendar'
import { TodaysFocus } from './components/staff/TodaysFocus'
import { RecentActivityFeed } from './components/staff/RecentActivityFeed'

export default function AdminDashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { isLoading, isError } = useAdminDashboard()

  const today = new Date()
  const calStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const calEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const { data: calendarEvents } = useCalendarEvents(calStart, calEnd)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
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
      <div className="px-6 pt-4">
        <SampleDataBanner />
      </div>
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
