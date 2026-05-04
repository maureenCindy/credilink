import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import {
  ArrowRight, CreditCard, FileText,
  Clock, Zap, Pencil, Send, ShieldCheck, XCircle, ChevronDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ActivityEvent {
  id: string
  type: 'STATUS_CHANGE' | 'CREATED' | 'UPDATED' | 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'RECALLED' | 'PAYMENT' | 'OTHER'
  timestamp: string
  title: string
  description?: string | null
  actorEmail?: string | null
  // Resolved actor display name (first + last, falling back to email server-side). UI shows
  // this as the primary attribution; email becomes the tooltip.
  actorName?: string | null
}

interface TimelineEvent {
  id: string
  timestamp: string
  title: string
  description?: string
  icon: typeof ArrowRight
  color: string
  actorName?: string
  actorEmail?: string
  type: ActivityEvent['type']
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

// Filter chips bucket the 9 activity types into 4 user-meaningful groups. PAYMENT events tend
// to dominate high-frequency loan timelines, so giving the user a one-click way to hide them
// (or focus on them) is the most-asked workflow.
type TypeFilter = 'all' | 'status' | 'payments' | 'approvals' | 'updates'
const TYPE_FILTER_BUCKETS: Record<Exclude<TypeFilter, 'all'>, ActivityEvent['type'][]> = {
  status: ['STATUS_CHANGE', 'CREATED'],
  payments: ['PAYMENT'],
  approvals: ['SUBMITTED', 'APPROVED', 'REJECTED', 'RECALLED'],
  updates: ['UPDATED', 'OTHER'],
}

// Lazy-render budget. Backend returns the full timeline (no pagination yet); cap initial
// render to the most recent N events. Long-running ACTIVE loans with many payments would
// otherwise dump hundreds of rows on first paint.
const INITIAL_VISIBLE = 30

interface ActivityTabProps {
  loanId: string
}

export function ActivityTab({ loanId }: ActivityTabProps) {
  // Unified activity feed — backend builds it from status history + loan + payment audit logs.
  const { data: activityEvents, isLoading, isError, refetch } = useQuery({
    queryKey: ['loan-activity', loanId],
    queryFn: () =>
      apiClient.get<ApiResponse<ActivityEvent[]>>(`/loans/${loanId}/activity`).then((r) => r.data.data),
    enabled: !!loanId,
  })

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [showAll, setShowAll] = useState(false)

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
        actorName: ev.actorName ?? undefined,
        actorEmail: ev.actorEmail ?? undefined,
        type: ev.type,
      }
    }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [activityEvents])

  // Counts per bucket — used to label filter chips and to hide buckets that don't apply to
  // this loan. Computed off the unfiltered set so chip labels stay stable as the user clicks.
  const bucketCounts = useMemo(() => {
    const c: Record<Exclude<TypeFilter, 'all'>, number> = { status: 0, payments: 0, approvals: 0, updates: 0 }
    for (const e of timeline) {
      for (const [bucket, types] of Object.entries(TYPE_FILTER_BUCKETS) as [Exclude<TypeFilter, 'all'>, ActivityEvent['type'][]][]) {
        if (types.includes(e.type)) c[bucket]++
      }
    }
    return c
  }, [timeline])

  const filteredTimeline = useMemo(() => {
    if (typeFilter === 'all') return timeline
    const allowed = TYPE_FILTER_BUCKETS[typeFilter]
    return timeline.filter((e) => allowed.includes(e.type))
  }, [timeline, typeFilter])

  // Slice for lazy-render. Older events stay one click away.
  const { visibleTimeline, hiddenCount } = useMemo(() => {
    if (showAll || filteredTimeline.length <= INITIAL_VISIBLE) {
      return { visibleTimeline: filteredTimeline, hiddenCount: 0 }
    }
    return {
      visibleTimeline: filteredTimeline.slice(0, INITIAL_VISIBLE),
      hiddenCount: filteredTimeline.length - INITIAL_VISIBLE,
    }
  }, [filteredTimeline, showAll])

  // Date grouping — break the flat list into Today / Yesterday / This week / Older buckets.
  // Done on the visible slice so expanding "Show older" picks up the right buckets without
  // recomputing what was already on screen.
  const groupedTimeline = useMemo(() => groupByDate(visibleTimeline), [visibleTimeline])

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

  // Error state with retry — distinct from "no activity yet" so the user knows the empty
  // surface is not a load failure.
  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        <p>Couldn't load activity timeline.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] font-semibold">Activity timeline</p>
        <span className="text-xs text-muted-foreground">{timeline.length} event{timeline.length === 1 ? '' : 's'}</span>
      </div>

      {/* Type filter chips — only render buckets with at least one event so we don't dangle
          empty "Approvals" chip on a loan that's never had an approval workflow. Click toggles
          the filter on/off; "All" returns the full set. */}
      {timeline.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <FilterChip label={`All · ${timeline.length}`} active={typeFilter === 'all'} onClick={() => setTypeFilter('all')} />
          {bucketCounts.status > 0 && (
            <FilterChip label={`Status · ${bucketCounts.status}`} active={typeFilter === 'status'} onClick={() => setTypeFilter(typeFilter === 'status' ? 'all' : 'status')} />
          )}
          {bucketCounts.payments > 0 && (
            <FilterChip label={`Payments · ${bucketCounts.payments}`} active={typeFilter === 'payments'} onClick={() => setTypeFilter(typeFilter === 'payments' ? 'all' : 'payments')} />
          )}
          {bucketCounts.approvals > 0 && (
            <FilterChip label={`Approvals · ${bucketCounts.approvals}`} active={typeFilter === 'approvals'} onClick={() => setTypeFilter(typeFilter === 'approvals' ? 'all' : 'approvals')} />
          )}
          {bucketCounts.updates > 0 && (
            <FilterChip label={`Updates · ${bucketCounts.updates}`} active={typeFilter === 'updates'} onClick={() => setTypeFilter(typeFilter === 'updates' ? 'all' : 'updates')} />
          )}
        </div>
      )}

      {timeline.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <Clock className="mx-auto h-6 w-6 text-muted-foreground/40" />
          <p className="mt-2 text-sm text-muted-foreground">No activity recorded yet.</p>
        </div>
      ) : filteredTimeline.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center">
          <p className="text-sm text-muted-foreground">No events match this filter.</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline rail */}
          <div className="absolute bottom-0 top-0 left-3.5 w-px bg-border" aria-hidden="true" />

          <ol className="space-y-0">
            {groupedTimeline.map((group) => (
              <li key={group.label}>
                {/* Date bucket header — sits flush above the events for that period. Acts as a
                    visual breakpoint in long timelines so users don't lose their place. */}
                <div className="relative mb-2 ml-10 mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </div>
                <ol className="space-y-0">
                  {group.events.map((event) => {
                    const Icon = event.icon
                    const actorTooltip = event.actorEmail ?? undefined
                    return (
                      <li key={event.id} className="relative flex gap-4 pb-6">
                        <div className="relative z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center">
                          <div className={cn('flex h-6 w-6 items-center justify-center rounded-full', event.color)}>
                            <Icon className="h-3 w-3 text-white" aria-hidden="true" />
                          </div>
                        </div>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <p
                              className="line-clamp-2 text-[13px] font-medium"
                              title={event.title}
                            >
                              {event.title}
                            </p>
                            <span className="shrink-0 text-[11px] text-muted-foreground" title={fmtDateTime(event.timestamp)}>
                              {relativeTime(event.timestamp)}
                            </span>
                          </div>
                          {event.description && (
                            <p
                              className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground"
                              title={event.description}
                            >
                              {event.description}
                            </p>
                          )}
                          {event.actorName && (
                            <span
                              className="mt-1 inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                              title={actorTooltip}
                            >
                              by {event.actorName}
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </li>
            ))}
          </ol>

          {/* Lazy-render expand. Only renders the dashed reveal when there are hidden events
              and they don't already fit a single page. */}
          {hiddenCount > 0 && (
            <div className="mt-2 ml-10">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="flex items-center gap-1.5 rounded-md border border-dashed px-3 py-1.5 text-[11.5px] font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              >
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                Show {hiddenCount} older event{hiddenCount === 1 ? '' : 's'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Group events into Today / Yesterday / This week / Older buckets. Buckets are computed from
// the local-day boundary (so an event from "yesterday at 23:00" reads as Yesterday, not "this
// week"). Empty buckets are dropped so we don't render headers with no events.
function groupByDate(events: TimelineEvent[]): { label: string; events: TimelineEvent[] }[] {
  if (events.length === 0) return []
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000
  const startOfWeek = startOfToday - 7 * 24 * 60 * 60 * 1000

  const today: TimelineEvent[] = []
  const yesterday: TimelineEvent[] = []
  const thisWeek: TimelineEvent[] = []
  const older: TimelineEvent[] = []
  for (const e of events) {
    const t = new Date(e.timestamp).getTime()
    if (t >= startOfToday) today.push(e)
    else if (t >= startOfYesterday) yesterday.push(e)
    else if (t >= startOfWeek) thisWeek.push(e)
    else older.push(e)
  }
  const groups: { label: string; events: TimelineEvent[] }[] = []
  if (today.length) groups.push({ label: 'Today', events: today })
  if (yesterday.length) groups.push({ label: 'Yesterday', events: yesterday })
  if (thisWeek.length) groups.push({ label: 'Earlier this week', events: thisWeek })
  if (older.length) groups.push({ label: 'Older', events: older })
  return groups
}

// Filter chip — same pattern as Schedule + Payments + Documents. Aria-pressed lets screen
// readers announce the active filter.
function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-7 items-center rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
        active ? 'border-primary bg-primary/10 text-primary' : 'bg-background hover:bg-muted',
      )}
    >
      {label}
    </button>
  )
}
