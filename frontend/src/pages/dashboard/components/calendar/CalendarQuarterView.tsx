import { addDays, format, isToday, startOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import { cn } from '@/lib/utils'
import type { CalendarEvent, CalendarResponse } from '@/types/dashboard.types'

const DAYS_SHORT = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const QUARTER_MONTHS: Record<string, number[]> = {
  Q1: [0, 1, 2], Q2: [3, 4, 5], Q3: [6, 7, 8], Q4: [9, 10, 11],
}

interface CalendarQuarterViewProps {
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4'
  year: number
  events: CalendarResponse
  onDayClick: (date: Date) => void
}

function heatClass(events: CalendarEvent[]) {
  const hasOverdue = events.some(e => e.isOverdue || e.type === 'OVERDUE_ALERT')
  if (hasOverdue) return 'bg-red-500/50 dark:bg-red-500/40'
  if (events.length === 0) return 'bg-muted/30 dark:bg-muted/20'
  if (events.length <= 2) return 'bg-primary/20'
  if (events.length <= 4) return 'bg-primary/40'
  return 'bg-primary/70'
}

export function CalendarQuarterView({ quarter, year, events, onDayClick }: CalendarQuarterViewProps) {
  const months = QUARTER_MONTHS[quarter]

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {months.map((m) => {
          const firstDay = startOfMonth(new Date(year, m, 1))
          const lastDay = endOfMonth(firstDay)
          const gridStart = startOfWeek(firstDay, { weekStartsOn: 1 })

          // Build cells
          const cells: (Date | null)[] = []
          let cursor = gridStart
          // Leading blanks
          while (cursor < firstDay) {
            cells.push(null)
            cursor = addDays(cursor, 1)
          }
          // Days of month
          for (let d = 1; d <= lastDay.getDate(); d++) {
            cells.push(new Date(year, m, d))
          }
          // Trailing blanks to fill last week
          while (cells.length % 7 !== 0) cells.push(null)

          return (
            <div key={m}>
              <h4 className="mb-2 text-xs font-semibold text-muted-foreground tracking-wide">
                {MONTH_NAMES[m]} {year}
              </h4>
              <div className="grid grid-cols-7 mb-1">
                {DAYS_SHORT.map((d, i) => (
                  <div key={i} className="text-center text-[9px] font-semibold text-muted-foreground uppercase py-0.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-[2px]">
                {cells.map((date, i) => {
                  if (!date) return <div key={i} className="h-[18px]" />

                  const key = format(date, 'yyyy-MM-dd')
                  const dayEvents = events[key] ?? []
                  const today = isToday(date)

                  const tip = dayEvents.length > 0
                    ? `${format(date, 'MMM d')}: ${dayEvents.length} item${dayEvents.length > 1 ? 's' : ''}`
                    : format(date, 'MMM d')

                  return (
                    <button
                      key={key}
                      title={tip}
                      onClick={() => onDayClick(date)}
                      className={cn(
                        'h-[18px] rounded-[3px] transition-all hover:scale-125 hover:z-10',
                        heatClass(dayEvents),
                        today && 'outline outline-2 outline-primary outline-offset-1'
                      )}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-[10px] font-semibold text-muted-foreground">Legend:</span>
        {[
          { cls: 'bg-muted/30', label: 'Empty' },
          { cls: 'bg-primary/20', label: '1\u20132' },
          { cls: 'bg-primary/40', label: '3\u20134' },
          { cls: 'bg-primary/70', label: '5+' },
          { cls: 'bg-red-500/50', label: 'Overdue' },
        ].map(({ cls, label }) => (
          <div key={label} className="flex items-center gap-1">
            <div className={cn('h-3.5 w-3.5 rounded-[3px]', cls)} />
            <span className="text-[10px] text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
