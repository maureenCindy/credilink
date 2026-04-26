import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import {
  ArrowRight, CreditCard, FileText,
  Clock, Zap, Pencil, Send, ShieldCheck, XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ActivityEvent {
  id: string
  type: 'STATUS_CHANGE' | 'CREATED' | 'UPDATED' | 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'RECALLED' | 'PAYMENT' | 'OTHER'
  timestamp: string
  title: string
  description?: string | null
  actorEmail?: string | null
}

interface TimelineEvent {
  id: string
  timestamp: string
  title: string
  description?: string
  icon: typeof ArrowRight
  color: string
  meta?: string
}

const ACTIVITY_TYPE_META: Record<string, { icon: typeof ArrowRight; color: string }> = {
  STATUS_CHANGE: { icon: Zap, color: 'bg-emerald-500' },
  CREATED:       { icon: FileText, color: 'bg-primary' },
  UPDATED:       { icon: Pencil, color: 'bg-blue-500' },
  SUBMITTED:     { icon: Send, color: 'bg-blue-500' },
  RECALLED:      { icon: ArrowRight, color: 'bg-muted-foreground' },
  APPROVED:      { icon: ShieldCheck, color: 'bg-emerald-500' },
  REJECTED:      { icon: XCircle, color: 'bg-red-500' },
  PAYMENT:       { icon: CreditCard, color: 'bg-emerald-500' },
  OTHER:         { icon: ArrowRight, color: 'bg-muted-foreground' },
}

interface ActivityTabProps {
  loanId: string
}

export function ActivityTab({ loanId }: ActivityTabProps) {
  // Unified activity feed — backend builds it from status history + loan + payment audit logs.
  const { data: activityEvents, isLoading } = useQuery({
    queryKey: ['loan-activity', loanId],
    queryFn: () =>
      apiClient.get<ApiResponse<ActivityEvent[]>>(`/loans/${loanId}/activity`).then((r) => r.data.data),
    enabled: !!loanId,
  })

  const timeline = useMemo<TimelineEvent[]>(() => {
    return (activityEvents ?? []).map((ev) => {
      const meta = ACTIVITY_TYPE_META[ev.type] ?? ACTIVITY_TYPE_META.OTHER
      return {
        id: ev.id,
        timestamp: ev.timestamp,
        title: ev.title,
        description: ev.description ?? undefined,
        icon: meta.icon,
        color: meta.color,
        meta: ev.actorEmail ? `by ${ev.actorEmail}` : undefined,
      }
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [activityEvents])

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
