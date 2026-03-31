import { cn } from '@/lib/utils';

type BadgeVariant = 'loan' | 'payment' | 'repayment' | 'investor' | 'lender' | 'task';

interface StatusBadgeProps {
  status: string;
  variant?: BadgeVariant;
}

const colorMap: Record<BadgeVariant, Record<string, string>> = {
  loan: {
    DRAFT: 'bg-muted text-muted-foreground',
    AWAITING_AGREEMENT: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
    PENDING: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    MATURED: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    CLOSED: 'bg-muted text-muted-foreground',
    DEFAULTED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    RESTRUCTURED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  },
  payment: {
    PENDING: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    PENDING_APPROVAL: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    APPROVED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    CONFIRMED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    REJECTED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  },
  repayment: {
    PENDING: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    PAID: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    OVERDUE: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    PARTIALLY_PAID: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  },
  investor: {
    ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    SUSPENDED: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    DISABLED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  },
  lender: {
    ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    SUSPENDED: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    DISABLED: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  },
  task: {
    PENDING: 'bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-400',
    OPEN: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
    IN_PROGRESS: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    COMPLETED: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
    CANCELLED: 'bg-muted text-muted-foreground',
  },
};

const defaultColor = 'bg-muted text-muted-foreground';

export function StatusBadge({ status, variant = 'loan' }: StatusBadgeProps) {
  const variantColors = colorMap[variant] ?? {};
  const colorClass = variantColors[status] ?? defaultColor;

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        colorClass,
      )}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}
