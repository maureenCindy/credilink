import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns'
import { toZonedTime, format as formatTz } from 'date-fns-tz'

/** Map user-facing date format strings to date-fns patterns */
const DATE_FORMAT_MAP: Record<string, string> = {
  'DD/MM/YYYY': 'dd/MM/yyyy',
  'MM/DD/YYYY': 'MM/dd/yyyy',
  'YYYY-MM-DD': 'yyyy-MM-dd',
}

function toDateFnsPattern(dateFormat?: string): string {
  if (!dateFormat) return 'MMM d, yyyy'
  return DATE_FORMAT_MAP[dateFormat] ?? 'MMM d, yyyy'
}

function toDate(date: string | Date): Date | null {
  if (date instanceof Date) return isValid(date) ? date : null
  if (typeof date !== 'string' || !date) return null
  // Skip masked values from ResponseShaper
  if (date.includes('*')) return null
  const parsed = parseISO(date)
  return isValid(parsed) ? parsed : null
}

export function formatDate(date: string | Date | undefined | null, timezone?: string, dateFormat?: string): string {
  if (!date) return '—'
  const d = toDate(date)
  if (!d) return '—'
  const pattern = toDateFnsPattern(dateFormat)
  if (timezone) {
    const zoned = toZonedTime(d, timezone)
    return formatTz(zoned, pattern, { timeZone: timezone })
  }
  return format(d, pattern)
}

export function formatDateTime(date: string | Date | undefined | null, timezone?: string, dateFormat?: string): string {
  if (!date) return '—'
  const d = toDate(date)
  if (!d) return '—'
  const pattern = toDateFnsPattern(dateFormat) + ' h:mm a'
  if (timezone) {
    const zoned = toZonedTime(d, timezone)
    return formatTz(zoned, pattern, { timeZone: timezone })
  }
  return format(d, pattern)
}

export function formatRelative(date: string | Date): string {
  const d = toDate(date)
  return d ? formatDistanceToNow(d, { addSuffix: true }) : '—'
}
