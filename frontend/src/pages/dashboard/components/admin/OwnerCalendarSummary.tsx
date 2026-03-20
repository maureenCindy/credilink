import { format, startOfMonth, endOfMonth, addDays } from 'date-fns'
import { cn } from '@/lib/utils'
import type { CalendarResponse } from '@/types/dashboard.types'

interface OwnerCalendarSummaryProps {
  events: CalendarResponse
}

export function OwnerCalendarSummary({ events }: OwnerCalendarSummaryProps) {
  const today = new Date()
  const todayKey = format(today, 'yyyy-MM-dd')
  const todayEvents = events[todayKey] ?? []

  const overdueAlerts = todayEvents.filter(e => e.type === 'OVERDUE_ALERT').length

  // Maturities this month
  const monthStart = startOfMonth(today)
  const monthEnd = endOfMonth(today)
  let maturitiesThisMonth = 0
  let cursor = monthStart
  while (cursor <= monthEnd) {
    const key = format(cursor, 'yyyy-MM-dd')
    maturitiesThisMonth += (events[key] ?? []).filter(e => e.type === 'MATURITY').length
    cursor = addDays(cursor, 1)
  }

  // Repayments due this week (next 7 days)
  let repaymentsDueThisWeek = 0
  for (let i = 0; i < 7; i++) {
    const key = format(addDays(today, i), 'yyyy-MM-dd')
    repaymentsDueThisWeek += (events[key] ?? []).filter(e => e.type === 'REPAYMENT').length
  }

  const tiles = [
    { label: 'Events Today', value: todayEvents.length, color: '' },
    { label: 'Overdue Alerts', value: overdueAlerts, color: overdueAlerts > 0 ? 'text-red-600 dark:text-red-400' : '' },
    { label: 'Maturities This Month', value: maturitiesThisMonth, color: 'text-green-600 dark:text-green-400' },
    { label: 'Repayments Due This Week', value: repaymentsDueThisWeek, color: 'text-amber-600 dark:text-amber-400' },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-lg border bg-card px-4 py-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            {t.label}
          </div>
          <div className={cn('mt-1 text-xl font-bold font-mono', t.color)}>
            {t.value}
          </div>
        </div>
      ))}
    </div>
  )
}
