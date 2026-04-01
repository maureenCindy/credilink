import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckCheck, ExternalLink } from 'lucide-react'
import { useNotifications, useMarkAsRead, useMarkAllAsRead } from '@/hooks/useNotifications'
import { useNotificationStore } from '@/stores/notification.store'
import { formatRelative } from '@/lib/date'
import type { Notification } from '@/types/notification.types'

const TYPE_LABELS: Record<string, string> = {
  REPAYMENT_REMINDER: 'Repayment Reminder',
  OVERDUE_ALERT: 'Overdue Alert',
  MATURITY_WARNING: 'Maturity Warning',
  PAYMENT_RECEIVED: 'Payment Received',
  DISBURSEMENT_CONFIRM: 'Disbursement',
  TASK_ASSIGNED: 'Task Assigned',
  SYSTEM_ALERT: 'System',
}

const TYPE_COLORS: Record<string, string> = {
  REPAYMENT_REMINDER: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  OVERDUE_ALERT: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  MATURITY_WARNING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  PAYMENT_RECEIVED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  DISBURSEMENT_CONFIRM: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  TASK_ASSIGNED: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  SYSTEM_ALERT: 'bg-muted text-muted-foreground',
}

function getReferenceLink(n: Notification): string | null {
  if (!n.referenceType || !n.referenceId) return null
  switch (n.referenceType) {
    case 'LOAN': return `/loans/${n.referenceId}`
    case 'LENDER': return `/lenders/${n.referenceId}`
    case 'TASK': return `/tasks/${n.referenceId}`
    case 'ReportJob': return '/reports'
    default: return null
  }
}

export default function NotificationListPage() {
  const [page, setPage] = useState(0)
  const unreadCount = useNotificationStore((s) => s.unreadCount)
  const { data, isLoading } = useNotifications({ page, size: 20 })
  const markAsRead = useMarkAsRead()
  const markAllAsRead = useMarkAllAsRead()

  const notifications = data?.data ?? []
  const pagination = data?.pagination

  return (
    <div className="rounded-lg border bg-card p-6 shadow-sm">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            <p className="text-muted-foreground">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={() => markAllAsRead.mutate()}
              disabled={markAllAsRead.isPending}
              className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" />
              Mark all as read
            </button>
          )}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
            <p className="text-lg font-medium">No notifications</p>
            <p className="mt-1 text-sm text-muted-foreground">
              You'll be notified about important events here
            </p>
          </div>
        ) : (
          <div className="divide-y rounded-md border">
            {notifications.map((n) => {
              const link = getReferenceLink(n)
              return (
                <div
                  key={n.id}
                  className={`flex gap-4 p-4 ${n.isRead ? '' : 'bg-accent/20'}`}
                >
                  <div className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium ${TYPE_COLORS[n.type] ?? 'bg-muted text-muted-foreground'}`}>
                    {n.type.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">{n.title}</p>
                        <span className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${TYPE_COLORS[n.type] ?? 'bg-muted text-muted-foreground'}`}>
                          {TYPE_LABELS[n.type] ?? n.type}
                        </span>
                      </div>
                      <span className="flex-shrink-0 text-xs text-muted-foreground">
                        {formatRelative(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
                    <div className="mt-2 flex items-center gap-3">
                      {link && (
                        <Link
                          to={link}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          View details <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      {!n.isRead && (
                        <button
                          onClick={() => markAsRead.mutate(n.id)}
                          disabled={markAsRead.isPending}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          <Check className="h-3 w-3" /> Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements} total)
            </p>
            <div className="flex gap-2">
              <button
                disabled={pagination.isFirst}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                Previous
              </button>
              <button
                disabled={pagination.isLast}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
