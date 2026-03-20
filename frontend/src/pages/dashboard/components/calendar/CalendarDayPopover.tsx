import { useEffect, useRef } from 'react'
import { format } from 'date-fns'
import { X } from 'lucide-react'
import { CalendarEventCard } from './CalendarEventCard'
import type { CalendarEvent } from '@/types/dashboard.types'

interface CalendarDayPopoverProps {
  date: Date
  events: CalendarEvent[]
  anchorRect?: DOMRect
  onClose: () => void
  onViewWeek: (date: Date) => void
}

export function CalendarDayPopover({ date, events, anchorRect, onClose, onViewWeek }: CalendarDayPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [onClose])

  // Desktop: positioned popover with boundary clamping
  const desktopStyle = anchorRect
    ? {
        top: Math.min(anchorRect.bottom + 6, window.innerHeight - 320),
        left: Math.max(8, Math.min(anchorRect.left, window.innerWidth - 280)),
      }
    : { top: '50%', left: '50%' }

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50" onClick={onClose} />

      {/* Desktop popover */}
      <div
        ref={popoverRef}
        style={desktopStyle}
        className="fixed z-[60] hidden md:block min-w-[240px] max-w-[300px] rounded-lg border bg-background p-3.5 shadow-lg animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-sm font-semibold">
            {format(date, 'MMM d')}
          </span>
          <button
            onClick={onClose}
            className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
        <div className="space-y-1.5 max-h-[240px] overflow-y-auto">
          {events.map((ev) => (
            <CalendarEventCard key={ev.id} event={ev} compact />
          ))}
        </div>
        <button
          onClick={() => { onViewWeek(date); onClose() }}
          className="mt-2.5 w-full rounded-md border py-1.5 text-center text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          View week
        </button>
      </div>

      {/* Mobile bottom sheet */}
      <div className="fixed inset-x-0 bottom-0 z-[60] md:hidden animate-in slide-in-from-bottom duration-200">
        <div className="rounded-t-xl border-t bg-background pb-4 max-h-[60vh] overflow-y-auto">
          {/* Drag handle */}
          <div className="flex justify-center pt-2.5 pb-1">
            <div className="h-1 w-10 rounded-full bg-muted-foreground/20" />
          </div>
          <div className="px-4 pb-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">
                {format(date, 'EEEE, MMM d')}
              </span>
              <button
                onClick={onClose}
                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {events.map((ev) => (
                <CalendarEventCard key={ev.id} event={ev} compact />
              ))}
            </div>
            <button
              onClick={() => { onViewWeek(date); onClose() }}
              className="mt-3 w-full rounded-md border py-2 text-center text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              View week
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
