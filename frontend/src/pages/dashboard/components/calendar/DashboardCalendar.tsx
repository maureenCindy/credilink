import { useState, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  format, addDays, addMonths, startOfWeek, endOfWeek,
  startOfMonth, endOfMonth, parseISO,
} from 'date-fns'
import { useCalendarEvents } from '@/hooks/useDashboard'
import { CalendarNavigation, type CalendarViewMode } from './CalendarNavigation'
import { CalendarWeekView } from './CalendarWeekView'
import { CalendarMonthView } from './CalendarMonthView'
import { CalendarQuarterView } from './CalendarQuarterView'
import { CalendarDayPopover } from './CalendarDayPopover'
import type { CalendarEvent } from '@/types/dashboard.types'

const QUARTER_MAP: Record<string, 'Q1' | 'Q2' | 'Q3' | 'Q4'> = {
  Q1: 'Q1', Q2: 'Q2', Q3: 'Q3', Q4: 'Q4',
}

export function DashboardCalendar() {
  const [searchParams, setSearchParams] = useSearchParams()

  const viewParam = (searchParams.get('view') ?? '1W') as CalendarViewMode
  const dateParam = searchParams.get('date')
  const initialDate = dateParam ? parseISO(dateParam) : new Date()

  const [view, setView] = useState<CalendarViewMode>(viewParam)
  const [currentDate, setCurrentDate] = useState(initialDate)

  // Popover state
  const [popover, setPopover] = useState<{ date: Date; events: CalendarEvent[]; rect?: DOMRect } | null>(null)

  // Compute date range for the API call
  const { start, end } = useMemo(() => {
    if (view === '1W') {
      const ws = startOfWeek(currentDate, { weekStartsOn: 1 })
      return { start: format(ws, 'yyyy-MM-dd'), end: format(endOfWeek(ws, { weekStartsOn: 1 }), 'yyyy-MM-dd') }
    }
    if (view === '1M') {
      // Fetch a few extra days for leading/trailing cells
      const ms = addDays(startOfMonth(currentDate), -7)
      const me = addDays(endOfMonth(currentDate), 7)
      return { start: format(ms, 'yyyy-MM-dd'), end: format(me, 'yyyy-MM-dd') }
    }
    // Quarter
    const q = QUARTER_MAP[view]
    if (q) {
      const qMonth = { Q1: 0, Q2: 3, Q3: 6, Q4: 9 }[q]
      const year = currentDate.getFullYear()
      return {
        start: format(new Date(year, qMonth, 1), 'yyyy-MM-dd'),
        end: format(endOfMonth(new Date(year, qMonth + 2, 1)), 'yyyy-MM-dd'),
      }
    }
    return { start: '', end: '' }
  }, [view, currentDate])

  const { data: events, isLoading, isError } = useCalendarEvents(start, end)

  // Navigation title
  const title = useMemo(() => {
    if (view === '1W') {
      const ws = startOfWeek(currentDate, { weekStartsOn: 1 })
      const we = addDays(ws, 6)
      return `${format(ws, 'MMM d')} \u2013 ${format(we, 'MMM d, yyyy')}`
    }
    if (view === '1M') return format(currentDate, 'MMMM yyyy')
    return `${view} ${currentDate.getFullYear()}`
  }, [view, currentDate])

  // Sync URL
  const updateUrl = useCallback((v: CalendarViewMode, d: Date) => {
    const params = new URLSearchParams(searchParams)
    params.set('view', v)
    params.set('date', format(d, 'yyyy-MM-dd'))
    setSearchParams(params, { replace: true })
  }, [searchParams, setSearchParams])

  function handleViewChange(v: CalendarViewMode) {
    setView(v)
    updateUrl(v, currentDate)
  }

  function handleNavigate(dir: number) {
    let next: Date
    if (view === '1W') next = addDays(currentDate, dir * 7)
    else if (view === '1M') next = addMonths(currentDate, dir)
    else next = new Date(currentDate.getFullYear() + dir, currentDate.getMonth(), 1)
    setCurrentDate(next)
    updateUrl(view, next)
  }

  function handleToday() {
    const today = new Date()
    setCurrentDate(today)
    // If in quarter view, switch to current quarter
    if (['Q1', 'Q2', 'Q3', 'Q4'].includes(view)) {
      const q = `Q${Math.floor(today.getMonth() / 3) + 1}` as CalendarViewMode
      setView(q)
      updateUrl(q, today)
    } else {
      updateUrl(view, today)
    }
  }

  function handleDayClick(date: Date, rect: DOMRect) {
    const key = format(date, 'yyyy-MM-dd')
    const dayEvents = events?.[key] ?? []
    if (dayEvents.length > 0) {
      setPopover({ date, events: dayEvents, rect })
    }
  }

  function handleQuarterDayClick(date: Date) {
    setCurrentDate(date)
    setView('1W')
    updateUrl('1W', date)
  }

  function handleViewWeek(date: Date) {
    setCurrentDate(date)
    setView('1W')
    updateUrl('1W', date)
  }

  return (
    <div className="flex flex-col rounded-lg border bg-card overflow-hidden">
      <CalendarNavigation
        view={view}
        title={title}
        onViewChange={handleViewChange}
        onPrev={() => handleNavigate(-1)}
        onNext={() => handleNavigate(1)}
        onToday={handleToday}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : isError ? (
        <div className="px-4 py-8 text-center text-sm text-red-600 dark:text-red-400">
          Failed to load calendar events.
        </div>
      ) : (
        <>
          {view === '1W' && (
            <CalendarWeekView
              weekStart={currentDate}
              events={events ?? {}}
            />
          )}
          {view === '1M' && (
            <CalendarMonthView
              month={currentDate}
              events={events ?? {}}
              onDayClick={handleDayClick}
            />
          )}
          {QUARTER_MAP[view] && (
            <CalendarQuarterView
              quarter={QUARTER_MAP[view]}
              year={currentDate.getFullYear()}
              events={events ?? {}}
              onDayClick={handleQuarterDayClick}
            />
          )}
        </>
      )}

      {popover && (
        <CalendarDayPopover
          date={popover.date}
          events={popover.events}
          anchorRect={popover.rect}
          onClose={() => setPopover(null)}
          onViewWeek={handleViewWeek}
        />
      )}
    </div>
  )
}
