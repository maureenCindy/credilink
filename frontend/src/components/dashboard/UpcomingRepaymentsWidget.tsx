interface UpcomingRepaymentsWidgetProps {
  pendingCount: number
}

export function UpcomingRepaymentsWidget({
  pendingCount,
}: UpcomingRepaymentsWidgetProps) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="text-sm font-medium text-muted-foreground">
        Upcoming Repayments
      </h3>
      <p className="mt-3 text-3xl font-bold tracking-tight">{pendingCount}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {pendingCount === 0
          ? 'No pending repayments'
          : `${pendingCount} repayment${pendingCount === 1 ? '' : 's'} pending`}
      </p>
    </div>
  )
}
