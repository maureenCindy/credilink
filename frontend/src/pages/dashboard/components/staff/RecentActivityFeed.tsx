import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { auditApi } from '@/api/audit.api'
import { formatRelative } from '@/lib/date'
import { cn } from '@/lib/utils'
import {
  Plus, Pencil, Trash2, CheckCircle, Target, Upload, Banknote, FileText,
} from 'lucide-react'

const ACTION_ICONS: Record<string, { icon: typeof Plus; bg: string; fg: string }> = {
  CREATE:  { icon: Plus,        bg: 'bg-green-100 dark:bg-green-900/40',  fg: 'text-green-600 dark:text-green-400' },
  UPDATE:  { icon: Pencil,      bg: 'bg-blue-100 dark:bg-blue-900/40',   fg: 'text-blue-600 dark:text-blue-400' },
  DELETE:  { icon: Trash2,      bg: 'bg-red-100 dark:bg-red-900/40',     fg: 'text-red-600 dark:text-red-400' },
  APPROVE: { icon: CheckCircle, bg: 'bg-green-100 dark:bg-green-900/40', fg: 'text-green-600 dark:text-green-400' },
  CLAIM:   { icon: Target,      bg: 'bg-purple-100 dark:bg-purple-900/40', fg: 'text-purple-600 dark:text-purple-400' },
  UPLOAD:  { icon: Upload,      bg: 'bg-blue-100 dark:bg-blue-900/40',   fg: 'text-blue-600 dark:text-blue-400' },
  PAYMENT: { icon: Banknote,    bg: 'bg-amber-100 dark:bg-amber-900/40', fg: 'text-amber-600 dark:text-amber-400' },
}

const DEFAULT_ICON = { icon: FileText, bg: 'bg-muted', fg: 'text-muted-foreground' }

function getActionDisplay(action: string) {
  return ACTION_ICONS[action.toUpperCase()] ?? DEFAULT_ICON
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
              const Icon = display.icon
              return (
                <div key={entry.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <div className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
                    display.bg,
                  )}>
                    <Icon className={cn('h-3.5 w-3.5', display.fg)} />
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
