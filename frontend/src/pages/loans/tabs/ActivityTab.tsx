import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@/api/client'
import { usePaymentsByLoan } from '@/hooks/usePayments'
import type { ApiResponse } from '@/types/api.types'
import {
  ArrowRight, CreditCard, FileText, AlertTriangle, CheckCircle2,
  XCircle, Clock, Zap, RotateCcw,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatusHistoryEntry {
  id: string
  fromStatus: string | null
  toStatus: string
  changedBy: string | null
  reason: string | null
  changedAt: string
}

interface TimelineEvent {
  id: string
  type: 'status' | 'payment' | 'system'
  timestamp: string
  title: string
  description?: string
  icon: typeof ArrowRight
  color: string
  meta?: string
}

const STATUS_ICONS: Record<string, typeof ArrowRight> = {
  DRAFT: FileText,
  PENDING_APPROVAL: Clock,
  AWAITING_AGREEMENT: FileText,
  ACTIVE: Zap,
  DEFAULTED: AlertTriangle,
  RESTRUCTURED: RotateCcw,
  WRITTEN_OFF: XCircle,
  MATURED: CheckCircle2,
  CLOSED: CheckCircle2,
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-muted-foreground',
  PENDING_APPROVAL: 'bg-yellow-500',
  AWAITING_AGREEMENT: 'bg-blue-500',
  ACTIVE: 'bg-emerald-500',
  DEFAULTED: 'bg-red-500',
  RESTRUCTURED: 'bg-amber-500',
  WRITTEN_OFF: 'bg-red-700',
  MATURED: 'bg-blue-600',
  CLOSED: 'bg-muted-foreground',
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING_VERIFICATION: 'recorded (pending verification)',
  VERIFIED: 'verified',
  DISPUTED: 'disputed',
}

interface ActivityTabProps {
  loanId: string
}

export function ActivityTab({ loanId }: ActivityTabProps) {
  // Fetch status history
  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['loan-status-history', loanId],
    queryFn: () => apiClient.get<ApiResponse<StatusHistoryEntry[]>>(`/loans/${loanId}/status-history`).then((r) => r.data.data),
    enabled: !!loanId,
  })

  // Fetch payments
  const { data: paymentsData, isLoading: paymentsLoading } = usePaymentsByLoan(loanId)

  const isLoading = historyLoading || paymentsLoading

  // Combine into a single timeline
  const timeline = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = []

    // Status changes
    const history = historyData ?? []
    for (const entry of history) {
      const statusLabel = entry.toStatus.replace(/_/g, ' ')
      events.push({
        id: `status-${entry.id}`,
        type: 'status',
        timestamp: entry.changedAt,
        title: entry.fromStatus
          ? `Status changed to ${statusLabel}`
          : `Loan created as ${statusLabel}`,
        description: entry.reason || undefined,
        icon: STATUS_ICONS[entry.toStatus] ?? ArrowRight,
        color: STATUS_COLORS[entry.toStatus] ?? 'bg-muted-foreground',
        meta: entry.fromStatus ? `${entry.fromStatus.replace(/_/g, ' ')} → ${statusLabel}` : undefined,
      })
    }

    // Payment events
    const payments = paymentsData?.data ?? []
    for (const payment of payments) {
      const amt = typeof payment.amount === 'string' ? parseFloat(payment.amount) : payment.amount
      const fmtAmt = `${payment.currency} ${amt.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
      const statusLabel = PAYMENT_STATUS_LABELS[payment.status] ?? payment.status.toLowerCase()

      events.push({
        id: `payment-${payment.id}`,
        type: 'payment',
        timestamp: payment.createdAt,
        title: `Payment of ${fmtAmt} ${statusLabel}`,
        description: payment.paymentReference ? `Ref: ${payment.paymentReference}` : undefined,
        icon: CreditCard,
        color: payment.status === 'VERIFIED' ? 'bg-emerald-500' : payment.status === 'DISPUTED' ? 'bg-red-500' : 'bg-yellow-500',
        meta: payment.paymentMethod?.replace(/_/g, ' '),
      })
    }

    // Sort by timestamp descending (newest first)
    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    return events
  }, [historyData, paymentsData])

  const fmtDateTime = (dateStr: string) =>
    new Date(dateStr).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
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
        {[1, 2, 3, 4].map((i) => (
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
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[15px] font-semibold">Activity Timeline</p>
        <span className="text-xs text-muted-foreground">{timeline.length} events</span>
      </div>

      {timeline.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <Clock className="mx-auto h-6 w-6 text-muted-foreground/40" />
          <p className="mt-2 text-sm text-muted-foreground">No activity recorded yet.</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute bottom-0 left-[15px] top-0 w-px bg-border" />

          <div className="space-y-0">
            {timeline.map((event, idx) => {
              const Icon = event.icon
              return (
                <div key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
                  {/* Dot with icon */}
                  <div className="relative z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center">
                    <div className={cn('flex h-6 w-6 items-center justify-center rounded-full', event.color)}>
                      <Icon className="h-3 w-3 text-white" />
                    </div>
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[13px] font-medium">{event.title}</p>
                      <span className="shrink-0 text-[11px] text-muted-foreground" title={fmtDateTime(event.timestamp)}>
                        {relativeTime(event.timestamp)}
                      </span>
                    </div>
                    {event.description && (
                      <p className="mt-0.5 text-[12px] text-muted-foreground">{event.description}</p>
                    )}
                    {event.meta && (
                      <span className="mt-1 inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {event.meta}
                      </span>
                    )}
                    {idx === timeline.length - 1 && (
                      <p className="mt-1 text-[10px] text-muted-foreground/60">First event</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
