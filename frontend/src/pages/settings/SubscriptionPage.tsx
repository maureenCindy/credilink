import { usePlanUsage } from '@/hooks/useTenant'
import { PageHeader } from '@/components/common/PageHeader'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { cn } from '@/lib/utils'

function UsageBar({
  label,
  current,
  max,
}: {
  label: string
  current: number
  max: number
}) {
  const percentage = max > 0 ? Math.min((current / max) * 100, 100) : 0
  const isAtLimit = current >= max

  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={cn('text-muted-foreground', isAtLimit && 'font-medium text-red-600')}>
          {current} / {max}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            isAtLimit
              ? 'bg-red-500'
              : percentage >= 80
                ? 'bg-yellow-500'
                : 'bg-blue-500',
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

export default function SubscriptionPage() {
  const { data: usage, isLoading, isError } = usePlanUsage()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isError || !usage) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Subscription & Usage"
          description="View your current plan and resource usage"
        />
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          Failed to load subscription data.
        </div>
      </div>
    )
  }

  const isAtAnyLimit =
    usage.currentInvestors >= usage.maxInvestors ||
    usage.currentLoans >= usage.maxLoans ||
    usage.currentUsers >= usage.maxUsers

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription & Usage"
        description="View your current plan and resource usage"
      />

      {/* Current plan */}
      <div className="rounded-lg border bg-card p-6">
        <h3 className="text-sm font-medium text-muted-foreground">Current Plan</h3>
        <p className="mt-2 text-2xl font-bold">{usage.tier}</p>
      </div>

      {/* Usage bars */}
      <div className="rounded-lg border bg-card p-6">
        <h3 className="mb-6 text-sm font-medium">Resource Usage</h3>
        <div className="space-y-6">
          <UsageBar
            label="Investors"
            current={usage.currentInvestors}
            max={usage.maxInvestors}
          />
          <UsageBar
            label="Loans"
            current={usage.currentLoans}
            max={usage.maxLoans}
          />
          <UsageBar
            label="Users"
            current={usage.currentUsers}
            max={usage.maxUsers}
          />
        </div>
      </div>

      {/* Upgrade CTA */}
      {isAtAnyLimit && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-6 dark:border-yellow-900 dark:bg-yellow-950">
          <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
            You've reached your plan limit
          </h3>
          <p className="mt-1 text-sm text-yellow-700 dark:text-yellow-300">
            Upgrade your plan to add more investors, loans, or users.
          </p>
          <button className="mt-4 rounded-md bg-yellow-600 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2">
            Upgrade Plan
          </button>
        </div>
      )}
    </div>
  )
}
