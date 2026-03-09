import type { Loan } from '@/types/loan.types'
import { LoanStatusTimeline } from './LoanStatusTimeline'

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatInterestModel(model: string) {
  const labels: Record<string, string> = {
    COMPOUNDED_BULLET: 'Compounded Bullet',
    NON_COMPOUND_MONTHLY: 'Non-Compound Monthly',
    NON_COMPOUND_BULLET: 'Non-Compound Bullet',
  }
  return labels[model] ?? model
}

const statusColors: Record<string, string> = {
  DRAFT: 'bg-muted text-muted-foreground',
  ACTIVE: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  MATURED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  DEFAULTED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  CLOSED: 'bg-muted text-muted-foreground',
  RESTRUCTURED: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
}

interface LoanDetailCardProps {
  loan: Loan
}

export function LoanDetailCard({ loan }: LoanDetailCardProps) {
  return (
    <div className="space-y-6 rounded-lg border bg-card p-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">{loan.loanCode}</h2>
          <p className="text-sm text-muted-foreground">
            Created {formatDate(loan.createdAt)}
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[loan.status] ?? 'bg-muted text-muted-foreground'}`}
        >
          {loan.status}
        </span>
      </div>

      {/* Timeline */}
      <LoanStatusTimeline currentStatus={loan.status} />

      {/* Details grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DetailItem label="Investor" value={loan.investorName} />
        <DetailItem
          label="Principal Amount"
          value={formatCurrency(loan.principalAmount, loan.currency)}
        />
        <DetailItem
          label="Proceeds"
          value={formatCurrency(loan.proceeds, loan.currency)}
        />
        <DetailItem label="Interest Rate" value={`${loan.interestRate}%`} />
        {loan.effectiveRate !== undefined && (
          <DetailItem label="Effective Rate" value={`${loan.effectiveRate}%`} />
        )}
        <DetailItem
          label="Interest Model"
          value={formatInterestModel(loan.interestModel)}
        />
        <DetailItem
          label="Disbursement Date"
          value={formatDate(loan.disbursementDate)}
        />
        <DetailItem
          label="Maturity Date"
          value={formatDate(loan.maturityDate)}
        />
        <DetailItem
          label="Duration"
          value={
            loan.tenorMonths
              ? `${loan.tenorMonths} month${loan.tenorMonths !== 1 ? 's' : ''}`
              : `${loan.tenorDays ?? loan.repaymentPeriods} day${(loan.tenorDays ?? loan.repaymentPeriods) !== 1 ? 's' : ''}`
          }
        />
        <DetailItem
          label="Repayment Periods"
          value={String(loan.repaymentPeriods)}
        />
        {loan.totalInterest !== undefined && (
          <DetailItem
            label="Total Interest"
            value={formatCurrency(loan.totalInterest, loan.currency)}
          />
        )}
        {loan.maturityAmount !== undefined && (
          <DetailItem
            label="Maturity Amount"
            value={formatCurrency(loan.maturityAmount, loan.currency)}
          />
        )}
        {loan.monthlyRepayment !== undefined && (
          <DetailItem
            label="Monthly Repayment"
            value={formatCurrency(loan.monthlyRepayment, loan.currency)}
          />
        )}
        {loan.assetClass && (
          <DetailItem label="Asset Class" value={loan.assetClass} />
        )}
      </div>
    </div>
  )
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  )
}
