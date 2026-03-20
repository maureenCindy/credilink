import { useNavigate } from 'react-router-dom'
import { FileText, Wrench, Banknote, Calendar, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/currency'
import type { CalendarEvent } from '@/types/dashboard.types'

const TYPE_STYLES: Record<string, { border: string; bg: string; icon: typeof FileText }> = {
  'TASK:DOCUMENT':      { border: 'border-l-blue-500 dark:border-l-blue-400',     bg: 'bg-blue-50 dark:bg-blue-950/40',     icon: FileText },
  'TASK:CUSTOM':        { border: 'border-l-purple-500 dark:border-l-purple-400', bg: 'bg-purple-50 dark:bg-purple-950/40', icon: Wrench },
  'TASK:REPAYMENT':     { border: 'border-l-amber-500 dark:border-l-amber-400',   bg: 'bg-amber-50 dark:bg-amber-950/40',   icon: Banknote },
  'REPAYMENT':          { border: 'border-l-amber-500 dark:border-l-amber-400',   bg: 'bg-amber-50 dark:bg-amber-950/40',   icon: Banknote },
  'MATURITY':           { border: 'border-l-green-500 dark:border-l-green-400',   bg: 'bg-green-50 dark:bg-green-950/40',   icon: Calendar },
  'OVERDUE_ALERT':      { border: 'border-l-red-500 dark:border-l-red-400',       bg: 'bg-red-50 dark:bg-red-950/40',       icon: AlertTriangle },
}

const PRIORITY_STYLES: Record<string, string> = {
  URGENT: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  HIGH:   'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  MEDIUM: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  LOW:    'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
}

function getStyle(event: CalendarEvent) {
  if (event.type === 'OVERDUE_ALERT' || event.isOverdue) return TYPE_STYLES['OVERDUE_ALERT']
  if (event.type === 'TASK' && event.category) return TYPE_STYLES[`TASK:${event.category}`] ?? TYPE_STYLES['TASK:CUSTOM']
  return TYPE_STYLES[event.type] ?? TYPE_STYLES['TASK:CUSTOM']
}

interface CalendarEventCardProps {
  event: CalendarEvent
  compact?: boolean
}

export function CalendarEventCard({ event, compact }: CalendarEventCardProps) {
  const navigate = useNavigate()
  const style = getStyle(event)
  const Icon = style.icon

  const subtitle = event.loanCode
    ? event.amount
      ? `${event.loanCode} \u00b7 ${formatCurrency(event.amount, event.currency ?? 'USD')}`
      : event.loanCode
    : event.alertAge
      ? `${event.alertAge}d overdue`
      : null

  function handleClick() {
    if (event.type === 'TASK') navigate(`/tasks/${event.id}`)
    else if (event.loanCode) navigate(`/loans?search=${event.loanCode}`)
  }

  const tooltip = [
    event.title,
    subtitle,
    event.priority && `Priority: ${event.priority}`,
    event.status && `Status: ${event.status}`,
  ].filter(Boolean).join('\n')

  return (
    <button
      onClick={handleClick}
      title={tooltip}
      className={cn(
        'w-full rounded-md border-l-[3px] text-left transition-all hover:shadow-sm',
        style.border, style.bg,
        compact ? 'px-2 py-1.5' : 'px-2.5 py-2',
        'animate-in fade-in slide-in-from-bottom-1 duration-200'
      )}
    >
      <div className="flex items-start gap-1.5">
        <Icon className={cn('mt-0.5 shrink-0', compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
        <div className="min-w-0 flex-1">
          <p className={cn('truncate font-semibold leading-tight', compact ? 'text-[11px]' : 'text-xs')}>
            {event.title}
          </p>
          {subtitle && (
            <p className={cn('truncate font-mono text-muted-foreground', compact ? 'text-[10px]' : 'text-[11px] mt-0.5')}>
              {subtitle}
            </p>
          )}
          {event.priority && !compact && (
            <span className={cn(
              'mt-1 inline-block rounded-full px-1.5 py-px text-[9px] font-bold uppercase tracking-wide',
              PRIORITY_STYLES[event.priority] ?? ''
            )}>
              {event.priority}
            </span>
          )}
        </div>
      </div>
    </button>
  )
}
