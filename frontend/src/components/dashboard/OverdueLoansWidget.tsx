import { cn } from '@/lib/utils'

interface OverdueLoansWidgetProps {
  overdueCount: number
}

export function OverdueLoansWidget({ overdueCount }: OverdueLoansWidgetProps) {
  const hasOverdue = overdueCount > 0

  return (
    <div
      className={cn(
        'rounded-lg border p-6',
        hasOverdue
          ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950'
          : 'bg-card',
      )}
    >
      <h3
        className={cn(
          'text-sm font-medium',
          hasOverdue ? 'text-red-800 dark:text-red-200' : 'text-muted-foreground',
        )}
      >
        Overdue Loans
      </h3>
      <p
        className={cn(
          'mt-3 text-3xl font-bold tracking-tight',
          hasOverdue ? 'text-red-900 dark:text-red-100' : 'text-foreground',
        )}
      >
        {overdueCount}
      </p>
      <p
        className={cn(
          'mt-1 text-sm',
          hasOverdue ? 'text-red-700 dark:text-red-300' : 'text-muted-foreground',
        )}
      >
        {hasOverdue ? 'Requires immediate attention' : 'No overdue loans'}
      </p>
    </div>
  )
}
