import { format, formatDistanceToNow, parseISO } from 'date-fns';

function toDate(date: string | Date): Date {
  if (typeof date === 'string') {
    return parseISO(date);
  }
  return date;
}

export function formatDate(date: string | Date | undefined | null): string {
  if (!date) return '—';
  return format(toDate(date), 'MMM d, yyyy');
}

export function formatDateTime(date: string | Date | undefined | null): string {
  if (!date) return '—';
  return format(toDate(date), 'MMM d, yyyy h:mm a');
}

export function formatRelative(date: string | Date): string {
  return formatDistanceToNow(toDate(date), { addSuffix: true });
}
