import type { RepaymentScheduleEntry } from '@/types/loan.types'

const statusColors: Record<string, string> = {
  PENDING: 'bg-muted text-muted-foreground',
  PAID: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  PARTIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  OVERDUE: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  WAIVED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

interface RepaymentScheduleTableProps {
  repayments: RepaymentScheduleEntry[]
}

export function RepaymentScheduleTable({ repayments }: RepaymentScheduleTableProps) {
  if (repayments.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center">
        <p className="text-muted-foreground">No repayment schedule generated yet.</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">#</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Due Date</th>
            <th className="px-4 py-3 text-right font-medium text-muted-foreground">Expected Amount</th>
            <th className="px-4 py-3 text-right font-medium text-muted-foreground">Amount Paid</th>
            <th className="px-4 py-3 text-right font-medium text-muted-foreground">Outstanding</th>
            <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
          </tr>
        </thead>
        <tbody>
          {repayments.map((entry) => (
            <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/30">
              <td className="px-4 py-3 font-medium">{entry.periodNumber}</td>
              <td className="px-4 py-3">{formatDate(entry.dueDate)}</td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatCurrency(entry.expectedAmount)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {entry.actualAmountPaid !== undefined
                  ? formatCurrency(entry.actualAmountPaid)
                  : '-'}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatCurrency(entry.outstandingBalance)}
              </td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[entry.status] ?? 'bg-muted text-muted-foreground'}`}
                >
                  {entry.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
