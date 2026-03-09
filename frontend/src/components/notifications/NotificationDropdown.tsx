import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react'
import { useNotifications, useUnreadCount, useMarkAsRead, useMarkAllAsRead } from '@/hooks/useNotifications'
import { useNotificationStore } from '@/stores/notification.store'
import type { Notification } from '@/types/notification.types'
import { formatRelative } from '@/lib/date'

const TYPE_COLORS: Record<string, string> = {
  REPAYMENT_REMINDER: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  OVERDUE_ALERT: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  MATURITY_WARNING: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  PAYMENT_RECEIVED: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  DISBURSEMENT_CONFIRM: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  TASK_ASSIGNED: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  SYSTEM_ALERT: 'bg-muted text-muted-foreground',
}

function getReferenceLink(notification: Notification): string | null {
  if (!notification.referenceType || !notification.referenceId) return null
  switch (notification.referenceType) {
    case 'LOAN': return `/loans/${notification.referenceId}`
    case 'INVESTOR': return `/investors/${notification.referenceId}`
    default: return null
  }
}

export function NotificationDropdown() {
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const unreadCount = useNotificationStore((s) => s.unreadCount)

  useUnreadCount()

  const { data } = useNotifications({ page: 0, size: 10 })
  const markAsRead = useMarkAsRead()
  const markAllAsRead = useMarkAllAsRead()

  const notifications = data?.data ?? []

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  function handleMarkRead(notification: Notification) {
    if (!notification.isRead) {
      markAsRead.mutate(notification.id)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-md p-2 text-muted-foreground hover:bg-accent"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-96 rounded-lg border bg-card shadow-lg">
          {/* Header */}
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead.mutate()}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                disabled={markAllAsRead.isPending}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all as read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                No notifications yet
              </div>
            ) : (
              notifications.map((n) => {
                const link = getReferenceLink(n)
                return (
                  <div
                    key={n.id}
                    className={`flex gap-3 border-b px-4 py-3 last:border-0 ${
                      n.isRead ? 'opacity-60' : 'bg-accent/30'
                    }`}
                  >
                    <div className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs ${TYPE_COLORS[n.type] ?? 'bg-muted text-muted-foreground'}`}>
                      {n.type[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-tight">{n.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          {formatRelative(n.createdAt)}
                        </span>
                        {link && (
                          <Link
                            to={link}
                            onClick={() => { handleMarkRead(n); setOpen(false) }}
                            className="inline-flex items-center gap-0.5 text-[11px] text-primary hover:underline"
                          >
                            View <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        {!n.isRead && (
                          <button
                            onClick={() => handleMarkRead(n)}
                            className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            <Check className="h-3 w-3" /> Read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t px-4 py-2">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="block text-center text-xs font-medium text-primary hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
