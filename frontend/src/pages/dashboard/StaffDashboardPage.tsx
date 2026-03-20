import { format, startOfWeek, endOfWeek } from 'date-fns'
import { useAuthStore } from '@/stores/auth.store'
import { useStaffDashboard, useCalendarEvents } from '@/hooks/useDashboard'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { DashboardCalendar } from './components/calendar'
import { StaffMetricsBar } from './components/staff/StaffMetricsBar'
import { TodaysFocus } from './components/staff/TodaysFocus'
import { RecentActivityFeed } from './components/staff/RecentActivityFeed'

export default function StaffDashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data: dashboard, isLoading, isError } = useStaffDashboard()

  // Fetch today's calendar events for TodaysFocus
  // Use a range that covers today for the focus card
  const today = new Date()
  const focusStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const focusEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  const { data: calendarEvents } = useCalendarEvents(focusStart, focusEnd)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isError || !dashboard) {
    return (
      <div className="space-y-6">
        <Header name={user?.firstName} />
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load dashboard data. Please try again later.
        </div>
      </div>
    )
  }

  const hasSections = dashboard.tasks || dashboard.loans || dashboard.repayments || dashboard.investors

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="px-5 py-4">
        <Header name={user?.firstName} />
      </div>

      {!hasSections && (
        <div className="mx-5 rounded-lg border bg-card p-8 text-center">
          <p className="text-muted-foreground">Your dashboard will appear here once your group permissions are configured.</p>
        </div>
      )}

      {/* Metrics Bar */}
      {dashboard.tasks && (
        <div>
          <div className="px-5 pb-2 pt-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Tasks</h2>
          </div>
          <StaffMetricsBar tasks={dashboard.tasks} />
        </div>
      )}

      {/* Calendar + Bottom Row: flush, full-width block */}
      <div className="border-t">
        <DashboardCalendar />
        <div className="grid gap-0 border-t lg:grid-cols-12">
          <div className="lg:col-span-8 lg:border-r border-b lg:border-b-0">
            {user?.id && <RecentActivityFeed userId={user.id} />}
          </div>
          <div className="lg:col-span-4">
            <TodaysFocus
              events={calendarEvents ?? {}}
              claimableCount={dashboard.tasks?.claimableCount ?? 0}
              flush
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function Header({ name }: { name?: string }) {
  const now = new Date()
  const hour = now.getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div>
      <h1 className="text-lg font-semibold tracking-tight">
        {greeting}{name ? `, ${name}` : ''}
      </h1>
      <p className="text-xs text-muted-foreground">
        {format(now, 'EEEE, d MMMM yyyy')}
      </p>
    </div>
  )
}
