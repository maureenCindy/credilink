import { cn } from '@/lib/utils';

type BadgeVariant = 'loan' | 'payment' | 'repayment';

interface StatusBadgeProps {
  status: string;
  variant?: BadgeVariant;
}

const colorMap: Record<BadgeVariant, Record<string, string>> = {
  loan: {
    PENDING: 'bg-yellow-100 text-yellow-800',
    ACTIVE: 'bg-green-100 text-green-800',
    CLOSED: 'bg-gray-100 text-gray-800',
    DEFAULTED: 'bg-red-100 text-red-800',
    RESTRUCTURED: 'bg-blue-100 text-blue-800',
  },
  payment: {
    PENDING: 'bg-yellow-100 text-yellow-800',
    CONFIRMED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
  },
  repayment: {
    PENDING: 'bg-yellow-100 text-yellow-800',
    PAID: 'bg-green-100 text-green-800',
    OVERDUE: 'bg-red-100 text-red-800',
    PARTIALLY_PAID: 'bg-blue-100 text-blue-800',
  },
};

const defaultColor = 'bg-gray-100 text-gray-800';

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
