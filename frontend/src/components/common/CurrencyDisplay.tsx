import { formatCurrency } from '@/lib/currency';

interface CurrencyDisplayProps {
  amount: number;
  currency?: string;
}

export function CurrencyDisplay({ amount, currency = 'USD' }: CurrencyDisplayProps) {
  return <span>{formatCurrency(amount, currency)}</span>;
}
