import { cn } from '@/lib/utils'
import type { StaffTaskSection } from '@/types/dashboard.types'

interface StaffMetricsBarProps {
  tasks: StaffTaskSection
}

interface MetricTile {
  label: string
  value: number
  sub: string
  accent?: 'red'
}

export function StaffMetricsBar({ tasks }: StaffMetricsBarProps) {
  const metrics: MetricTile[] = [
    { label: 'Open', value: tasks.myOpen, sub: 'assigned to you' },
    { label: 'In Progress', value: tasks.myInProgress, sub: 'active now' },
    { label: 'Overdue', value: tasks.myOverdue, sub: 'need urgent action', accent: tasks.myOverdue > 0 ? 'red' : undefined },
    { label: 'Due Soon', value: tasks.dueSoon, sub: 'within 7 days' },
    { label: 'Completed', value: tasks.completedThisWeek, sub: 'this week' },
    { label: 'Claimable', value: tasks.claimableCount, sub: 'in group queue' },
  ]

  return (
    <div className="grid grid-cols-3 md:grid-cols-6 border-b bg-card">
      {metrics.map((m) => (
        <div
          key={m.label}
          className={cn(
            'border-r last:border-r-0 px-4 py-3 transition-colors hover:bg-muted/30 cursor-default',
            m.accent === 'red' && 'bg-red-50 dark:bg-red-950/40 border-b border-b-red-200 dark:border-b-red-800',
          )}
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            {m.label}
          </div>
          <div className={cn(
            'mt-1 text-xl font-bold font-mono leading-none tracking-tight',
            m.accent === 'red' ? 'text-red-600 dark:text-red-400' : 'text-foreground',
          )}>
            {m.value}
          </div>
          <div className="mt-1 text-[10px] text-muted-foreground">{m.sub}</div>
        </div>
      ))}
    </div>
  )
}
