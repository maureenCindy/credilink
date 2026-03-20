import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { auditApi } from '@/api/audit.api'
import { formatRelative } from '@/lib/date'
import { cn } from '@/lib/utils'

const ACTION_ICONS: Record<string, { emoji: string; bg: string }> = {
  CREATE:  { emoji: '\u2795', bg: 'bg-green-100 dark:bg-green-900/40' },
  UPDATE:  { emoji: '\u270f\ufe0f', bg: 'bg-blue-100 dark:bg-blue-900/40' },
  DELETE:  { emoji: '\ud83d\uddd1\ufe0f', bg: 'bg-red-100 dark:bg-red-900/40' },
  APPROVE: { emoji: '\u2705', bg: 'bg-green-100 dark:bg-green-900/40' },
  CLAIM:   { emoji: '\ud83c\udfaf', bg: 'bg-purple-100 dark:bg-purple-900/40' },
  UPLOAD:  { emoji: '\ud83d\udcc4', bg: 'bg-blue-100 dark:bg-blue-900/40' },
  PAYMENT: { emoji: '\ud83d\udcb0', bg: 'bg-amber-100 dark:bg-amber-900/40' },
}

function getActionDisplay(action: string) {
  return ACTION_ICONS[action.toUpperCase()] ?? { emoji: '\ud83d\udcdd', bg: 'bg-muted' }
}

interface RecentActivityFeedProps {
  userId?: string
}

export function RecentActivityFeed({ userId }: RecentActivityFeedProps) {
  const params = userId ? { userId, size: 5 } : { size: 5 }
  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.auditLogs.list(params),
    queryFn: async () => {
      const { data } = await auditApi.getAuditLogs(params)
      return data.data
    },
  })

  if (isLoading) {
    return (
      <div>
        <div className="border-b px-4 py-2.5">
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Recent Activity
          </h4>
        </div>
        <div className="flex items-center justify-center py-10">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </div>
    )
  }

  const entries = data ?? []

  return (
    <div>
      <div className="border-b px-4 py-2.5">
        <h4 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Recent Activity
        </h4>
      </div>
      <div className="max-h-[320px] overflow-y-auto">
        {isError ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            Failed to load activity
          </div>
        ) : entries.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            No recent activity
          </div>
        ) : (
          <div className="divide-y">
            {entries.map((entry) => {
              const display = getActionDisplay(entry.action)
              return (
                <div key={entry.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <div className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sm',
                    display.bg,
                  )}>
                    {display.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {!userId && entry.userEmail && (
                        <span className="font-medium text-foreground">{entry.userEmail} &middot; </span>
                      )}
                      {entry.description}
                    </p>
                    <p className="mt-0.5 text-[10px] font-mono text-muted-foreground/60">
                      {formatRelative(entry.createdAt)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
