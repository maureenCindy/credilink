import { useQuery } from '@tanstack/react-query'
import { auditApi } from '@/api/audit.api'
import { queryKeys } from '@/lib/query-keys'

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-emerald-500',
  UPDATE: 'bg-blue-500',
  DELETE: 'bg-red-500',
  APPROVE: 'bg-green-500',
  REJECT: 'bg-orange-500',
  EXPORT: 'bg-violet-500',
}

const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Created',
  UPDATE: 'Updated',
  DELETE: 'Deleted',
  APPROVE: 'Approved',
  REJECT: 'Rejected',
  EXPORT: 'Exported',
}

interface ActivityTabProps {
  loanId: string
}

export function ActivityTab({ loanId }: ActivityTabProps) {
  const { data: auditData, isLoading } = useQuery({
    queryKey: [...queryKeys.auditLogs.all, 'loan', loanId],
    queryFn: () => auditApi.getAuditLogs({ entityType: 'Loan', size: 50 }).then((r) => r.data),
  })

  // Filter audit logs for this specific loan
  const entries = (auditData?.data ?? []).filter((e) => e.entityId === loanId)

  const fmtDateTime = (dateStr: string) =>
    new Date(dateStr).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

  const relativeTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    if (days < 7) return `${days}d ago`
    return fmtDateTime(dateStr)
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      <p className="mb-4 text-[15px] font-semibold">Audit & activity log</p>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <p className="text-muted-foreground">No activity recorded yet.</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute bottom-0 left-[15px] top-0 w-px bg-border" />

          <div className="space-y-0">
            {entries.map((entry, idx) => (
              <div key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
                {/* Dot */}
                <div className="relative z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center">
                  <div className={`h-2.5 w-2.5 rounded-full ${ACTION_COLORS[entry.action] ?? 'bg-muted-foreground'}`} />
                </div>

                {/* Content */}
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[13px]">
                      <span className="font-medium">{ACTION_LABELS[entry.action] ?? entry.action}</span>
                      {entry.description && (
                        <span className="text-muted-foreground"> — {entry.description}</span>
                      )}
                    </p>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {relativeTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                    by {entry.userEmail ?? 'System'}
                    {idx === entries.length - 1 && ' · First event'}
                  </p>

                  {/* State changes */}
                  {(entry.beforeState || entry.afterState) && (
                    <div className="mt-2 rounded-md border bg-muted/30 px-3 py-2 text-[11.5px]">
                      {entry.beforeState && (
                        <p className="text-muted-foreground">
                          <span className="font-medium text-foreground">Before:</span> {entry.beforeState}
                        </p>
                      )}
                      {entry.afterState && (
                        <p className="text-muted-foreground">
                          <span className="font-medium text-foreground">After:</span> {entry.afterState}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
