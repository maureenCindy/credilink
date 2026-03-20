import { format, addDays } from 'date-fns'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/currency'
import type { CalendarResponse } from '@/types/dashboard.types'

interface TodaysFocusProps {
  events: CalendarResponse
  /** Staff-only: claimable tasks in group queue */
  claimableCount?: number
  /** When true, shows tenant-wide focus items instead of staff-specific ones */
  tenantWide?: boolean
  /** When true, removes border and rounded corners to sit flush in a grid */
  flush?: boolean
}

export function TodaysFocus({ events, claimableCount = 0, tenantWide = false, flush = false }: TodaysFocusProps) {
  const today = new Date()
  const todayKey = format(today, 'yyyy-MM-dd')
  const todayEvents = events[todayKey] ?? []

  const tasksDue = todayEvents.filter(e => e.type === 'TASK')
  const overdueAlerts = todayEvents.filter(e => e.type === 'OVERDUE_ALERT')
  const repayments = todayEvents.filter(e => e.type === 'REPAYMENT')
  const maturities = todayEvents.filter(e => e.type === 'MATURITY')

  const repaymentTotal = repayments.reduce((sum, e) => sum + (e.amount ?? 0), 0)
  const overdueTotal = overdueAlerts.reduce((sum, e) => sum + (e.amount ?? 0), 0)
  const oldestOverdue = overdueAlerts.reduce((max, e) => Math.max(max, e.alertAge ?? 0), 0)

  // Repayments due this week (next 7 days including today)
  let weekRepaymentCount = 0
  let weekRepaymentTotal = 0
  for (let i = 0; i < 7; i++) {
    const key = format(addDays(today, i), 'yyyy-MM-dd')
    const dayRepayments = (events[key] ?? []).filter(e => e.type === 'REPAYMENT')
    weekRepaymentCount += dayRepayments.length
    weekRepaymentTotal += dayRepayments.reduce((sum, e) => sum + (e.amount ?? 0), 0)
  }

  type FocusItem = { label: string; count: string; dot: string; urgent: boolean }

  const items: FocusItem[] = tenantWide
    ? [
        {
          label: overdueAlerts.length > 0
            ? `${overdueAlerts.length} overdue alert${overdueAlerts.length > 1 ? 's' : ''}${oldestOverdue > 0 ? ` \u2014 oldest ${oldestOverdue}d` : ''}`
            : 'No overdue alerts',
          count: overdueAlerts.length > 0 ? formatCurrency(overdueTotal) : '0',
          dot: 'bg-red-500',
          urgent: overdueAlerts.length > 0,
        },
        {
          label: 'Tasks due today',
          count: String(tasksDue.length),
          dot: 'bg-blue-500',
          urgent: false,
        },
        {
          label: 'Repayments expected today',
          count: repaymentTotal > 0 ? formatCurrency(repaymentTotal) : '0',
          dot: 'bg-amber-500',
          urgent: false,
        },
        {
          label: 'Loans maturing today',
          count: String(maturities.length),
          dot: 'bg-green-500',
          urgent: false,
        },
        {
          label: 'Repayments due this week',
          count: weekRepaymentTotal > 0 ? `${weekRepaymentCount} (${formatCurrency(weekRepaymentTotal)})` : '0',
          dot: 'bg-amber-400',
          urgent: false,
        },
      ]
    : [
        {
          label: overdueAlerts.length > 0
            ? `${overdueAlerts.length} overdue${oldestOverdue > 0 ? ` \u2014 oldest ${oldestOverdue}d` : ''}`
            : 'No overdue alerts',
          count: overdueAlerts.length > 0 ? '!' : '0',
          dot: 'bg-red-500',
          urgent: overdueAlerts.length > 0,
        },
        {
          label: 'Tasks due today',
          count: String(tasksDue.length),
          dot: 'bg-blue-500',
          urgent: false,
        },
        {
          label: 'Repayments expected',
          count: repaymentTotal > 0 ? formatCurrency(repaymentTotal) : '0',
          dot: 'bg-amber-500',
          urgent: false,
        },
        {
          label: 'Claimable in group queue',
          count: String(claimableCount),
          dot: 'bg-purple-500',
          urgent: false,
        },
        {
          label: 'Loan matures today',
          count: String(maturities.length),
          dot: 'bg-green-500',
          urgent: false,
        },
      ]

  return (
    <div className={cn('bg-card', flush ? '' : 'rounded-lg border')}>
      <div className="border-b px-4 py-2.5">
        <h4 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Today's Focus
        </h4>
      </div>
      <div className="divide-y">
        {items.map((item) => (
          <div
            key={item.label}
            className={cn(
              'flex items-center justify-between px-4 py-3 transition-colors',
              item.urgent
                ? 'bg-red-50 dark:bg-red-950/40'
                : 'hover:bg-muted/30',
            )}
          >
            <div className="flex items-center gap-2.5">
              <div className={cn('h-2 w-2 rounded-full shrink-0', item.dot)} />
              <span className={cn(
                'text-xs',
                item.urgent ? 'text-red-600 dark:text-red-400 font-medium' : 'text-muted-foreground',
              )}>
                {item.label}
              </span>
            </div>
            <span className={cn(
              'font-mono text-sm font-bold',
              item.urgent ? 'text-red-600 dark:text-red-400' : 'text-foreground',
            )}>
              {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
