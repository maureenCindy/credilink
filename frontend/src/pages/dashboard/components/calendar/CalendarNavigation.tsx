import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export type CalendarViewMode = '1W' | '1M' | 'Q1' | 'Q2' | 'Q3' | 'Q4'

interface CalendarNavigationProps {
  view: CalendarViewMode
  title: string
  onViewChange: (view: CalendarViewMode) => void
  onPrev: () => void
  onNext: () => void
  onToday: () => void
}

const VIEW_MODES: CalendarViewMode[] = ['1W', '1M', 'Q1', 'Q2', 'Q3', 'Q4']

export function CalendarNavigation({
  view, title, onViewChange, onPrev, onNext, onToday,
}: CalendarNavigationProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5">
      {/* View mode selector */}
      <div className="flex gap-0.5 overflow-x-auto rounded-md border bg-muted/40 p-0.5">
        {VIEW_MODES.map((mode) => (
          <button
            key={mode}
            onClick={() => onViewChange(mode)}
            className={cn(
              'rounded px-2.5 py-1 text-xs font-medium transition-all whitespace-nowrap',
              view === mode
                ? 'bg-background text-foreground shadow-sm font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {mode}
          </button>
        ))}
      </div>

      {/* Nav center */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={onPrev}
          className="flex h-7 w-7 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[130px] text-center text-sm font-semibold font-mono">
          {title}
        </span>
        <button
          onClick={onNext}
          className="flex h-7 w-7 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Today button */}
      <button
        onClick={onToday}
        className="rounded-md border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        Today
      </button>
    </div>
  )
}
