import { addDays, format, isToday, startOfWeek, startOfMonth, endOfMonth, isSameMonth } from 'date-fns'
import { cn } from '@/lib/utils'
import type { CalendarEvent, CalendarResponse } from '@/types/dashboard.types'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const DOT_COLORS: Record<string, string> = {
  'TASK:DOCUMENT':  'bg-blue-500',
  'TASK:CUSTOM':    'bg-purple-500',
  'TASK:REPAYMENT': 'bg-amber-500',
  'REPAYMENT':      'bg-amber-500',
  'MATURITY':       'bg-green-500',
  'OVERDUE_ALERT':  'bg-red-500 ring-2 ring-red-300 dark:ring-red-700',
}

function dotColor(ev: CalendarEvent) {
  if (ev.isOverdue || ev.type === 'OVERDUE_ALERT') return DOT_COLORS['OVERDUE_ALERT']
  if (ev.type === 'TASK' && ev.category) return DOT_COLORS[`TASK:${ev.category}`] ?? DOT_COLORS['TASK:CUSTOM']
  return DOT_COLORS[ev.type] ?? DOT_COLORS['TASK:CUSTOM']
}

interface CalendarMonthViewProps {
  month: Date
  events: CalendarResponse
  onDayClick: (date: Date, rect: DOMRect) => void
}

export function CalendarMonthView({ month, events, onDayClick }: CalendarMonthViewProps) {
  const firstDay = startOfMonth(month)
  const lastDay = endOfMonth(month)

  // Build grid starting from Monday before (or on) the first day of month
  const gridStart = startOfWeek(firstDay, { weekStartsOn: 1 })

  // Build 6 weeks of cells (42 days max)
  const cells: Date[] = []
  let cursor = gridStart
  while (cells.length < 42) {
    cells.push(cursor)
    cursor = addDays(cursor, 1)
    if (cells.length >= 35 && cursor > lastDay && cursor.getDay() === 1) break
  }

  return (
    <div className="flex-1 overflow-y-auto p-3">
      {/* Day-of-week headers */}
      <div className="grid grid-cols-7 mb-1">
        {DAYS.map((d) => (
          <div key={d} className="text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((date) => {
          const key = format(date, 'yyyy-MM-dd')
          const dayEvents = events[key] ?? []
          const today = isToday(date)
          const inMonth = isSameMonth(date, month)

          const loadClass = dayEvents.length >= 5
            ? 'bg-primary/20 dark:bg-primary/15'
            : dayEvents.length >= 3
              ? 'bg-primary/12 dark:bg-primary/10'
              : dayEvents.length >= 1
                ? 'bg-primary/5 dark:bg-primary/5'
                : ''

          return (
            <button
              key={key}
              onClick={(e) => { if (dayEvents.length > 0) onDayClick(date, e.currentTarget.getBoundingClientRect()) }}
              className={cn(
                'min-h-[68px] md:min-h-[72px] rounded-md border p-1.5 text-left transition-all',
                inMonth ? 'bg-muted/20 hover:bg-muted/40' : 'opacity-30',
                today && 'border-primary border-2 bg-primary/5',
                loadClass,
                dayEvents.length > 0 && 'cursor-pointer'
              )}
            >
              <div className={cn(
                'text-xs font-semibold font-mono',
                today ? 'text-primary font-bold' : 'text-muted-foreground',
              )}>
                {date.getDate()}
              </div>
              {/* Dots */}
              <div className="mt-1 flex flex-wrap gap-1">
                {dayEvents.slice(0, 4).map((ev) => (
                  <div key={ev.id} className={cn('h-1.5 w-1.5 rounded-full', dotColor(ev))} />
                ))}
                {dayEvents.length > 4 && (
                  <span className="text-[9px] font-mono font-semibold text-muted-foreground">
                    +{dayEvents.length - 4}
                  </span>
                )}
              </div>
              {dayEvents.length > 0 && (
                <div className="mt-1 text-[9px] font-mono text-muted-foreground hidden md:block">
                  {dayEvents.length} item{dayEvents.length > 1 ? 's' : ''}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
