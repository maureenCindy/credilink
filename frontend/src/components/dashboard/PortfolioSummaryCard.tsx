import { formatCurrency } from '@/lib/currency'

interface PortfolioSummaryCardProps {
  totalPortfolioValue: number
  totalActiveLoans: number
  currency?: string
}

export function PortfolioSummaryCard({
  totalPortfolioValue,
  totalActiveLoans,
  currency = 'USD',
}: PortfolioSummaryCardProps) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="text-sm font-medium text-muted-foreground">
        Portfolio Summary
      </h3>
      <p className="mt-3 text-3xl font-bold tracking-tight">
        {formatCurrency(totalPortfolioValue, currency)}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        across{' '}
        <span className="font-medium text-foreground">{totalActiveLoans}</span>{' '}
        active {totalActiveLoans === 1 ? 'loan' : 'loans'}
      </p>
    </div>
  )
}
