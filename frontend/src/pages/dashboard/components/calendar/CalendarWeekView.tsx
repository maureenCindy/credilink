import { addDays, format, isToday, startOfWeek } from 'date-fns'
import { cn } from '@/lib/utils'
import { CalendarEventCard } from './CalendarEventCard'
import type { CalendarResponse } from '@/types/dashboard.types'

interface CalendarWeekViewProps {
  weekStart: Date
  events: CalendarResponse
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function CalendarWeekView({ weekStart, events }: CalendarWeekViewProps) {
  const monday = startOfWeek(weekStart, { weekStartsOn: 1 })

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    const key = format(date, 'yyyy-MM-dd')
    return { date, key, events: events[key] ?? [] }
  })

  return (
    <>
      {/* Desktop: 7-column grid */}
      <div className="hidden md:grid md:grid-cols-7 flex-1 overflow-hidden">
        {days.map((day, i) => {
          const today = isToday(day.date)
          return (
            <div key={day.key} className={cn('flex flex-col border-r last:border-r-0 min-h-[360px]')}>
              {/* Header */}
              <div className={cn(
                'shrink-0 border-b px-2.5 py-2',
                today ? 'bg-primary/5' : 'bg-muted/30'
              )}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {DAYS[i]}
                </div>
                <div className={cn(
                  'mt-0.5 flex h-7 w-7 items-center justify-center rounded-md font-mono text-lg font-bold',
                  today
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground'
                )}>
                  {day.date.getDate()}
                </div>
              </div>
              {/* Events */}
              <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
                {day.events.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center pt-8 text-xs text-muted-foreground/40">
                    &mdash;
                  </div>
                ) : (
                  day.events.slice(0, 5).map((ev) => (
                    <CalendarEventCard key={ev.id} event={ev} />
                  ))
                )}
                {day.events.length > 5 && (
                  <p className="text-center text-[10px] font-medium text-muted-foreground">
                    +{day.events.length - 5} more
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Mobile: vertical list, today first */}
      <div className="md:hidden space-y-1 p-3">
        {[...days].sort((a, b) => {
          if (isToday(a.date)) return -1
          if (isToday(b.date)) return 1
          return 0
        }).map((day) => {
          const today = isToday(day.date)
          return (
            <div key={day.key} className={cn(
              'rounded-lg border p-3',
              today && 'ring-2 ring-primary'
            )}>
              <div className="mb-2 flex items-center gap-2">
                <span className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-md font-mono text-sm font-bold',
                  today ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                )}>
                  {day.date.getDate()}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  {format(day.date, 'EEEE, MMM d')}
                </span>
              </div>
              {day.events.length === 0 ? (
                <p className="text-xs text-muted-foreground/50">No events</p>
              ) : (
                <div className="space-y-1">
                  {day.events.map((ev) => (
                    <CalendarEventCard key={ev.id} event={ev} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
