import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns';

function toDate(date: string | Date): Date | null {
  if (date instanceof Date) return isValid(date) ? date : null;
  if (typeof date !== 'string' || !date) return null;
  // Skip masked values from ResponseShaper
  if (date.includes('*')) return null;
  const parsed = parseISO(date);
  return isValid(parsed) ? parsed : null;
}

export function formatDate(date: string | Date | undefined | null): string {
  if (!date) return '—';
  const d = toDate(date);
  return d ? format(d, 'MMM d, yyyy') : '—';
}

export function formatDateTime(date: string | Date | undefined | null): string {
  if (!date) return '—';
  const d = toDate(date);
  return d ? format(d, 'MMM d, yyyy h:mm a') : '—';
}

export function formatRelative(date: string | Date): string {
  const d = toDate(date);
  return d ? formatDistanceToNow(d, { addSuffix: true }) : '—';
}
