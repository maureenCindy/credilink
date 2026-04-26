import { useMemo } from 'react'
import { Eye } from 'lucide-react'
import type { Loan, RepaymentScheduleEntry } from '@/types/loan.types'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'

interface ScheduleTabProps {
  repayments: RepaymentScheduleEntry[]
  repaymentsLoading: boolean
  currency: string
  loanStatus: string
  loan?: Loan
}

export function ScheduleTab({
  repayments,
  repaymentsLoading,
  currency,
  loanStatus,
  loan,
}: ScheduleTabProps) {
  const stats = useMemo(() => {
    if (!repayments.length) return null
    const paid = repayments.filter((r) => r.status === 'PAID').length
    const overdue = repayments.filter((r) => r.status === 'OVERDUE').length
    // Find the *earliest* unpaid entry — sort by due date first so partials on early periods win.
    const nextDue = [...repayments]
      .filter((r) => r.status === 'OVERDUE' || r.status === 'PENDING' || r.status === 'PARTIAL')
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())[0]
    return { paid, overdue, nextDue }
  }, [repayments])

  // DRAFT preview comes pre-computed from the backend on the loan response.
  const previewEntries = useMemo(() => {
    if (loanStatus !== 'DRAFT' || repayments.length > 0) return null
    return loan?.projectedCost?.schedule ?? null
  }, [loanStatus, repayments.length, loan])

  if (repaymentsLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
    )
  }

  if (repayments.length === 0 && previewEntries && previewEntries.length > 0) {
    return (
      <div>
        <div className="mb-3 flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-[12px] text-primary">
          <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <strong>Preview</strong> — final schedule generated when you activate. Dates and amounts may shift if you change terms or activate later.
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b bg-muted">
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 40 }}>#</th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Due date</th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Principal</th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Interest</th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Balance</th>
              </tr>
            </thead>
            <tbody>
              {previewEntries.map((e) => (
                <tr key={e.periodNumber} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted-foreground">{e.periodNumber}</td>
                  <td className="px-3.5 py-2.5">{formatDate(e.dueDate)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums">{formatCurrency(e.totalDue, currency)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">{formatCurrency(e.principalDue, currency)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">{formatCurrency(e.interestDue, currency)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">{formatCurrency(e.outstandingBalance, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  if (repayments.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-12 text-center">
        <p className="text-muted-foreground">No repayment schedule generated yet.</p>
        {loanStatus === 'DRAFT' && (
          <p className="mt-1 text-xs text-muted-foreground">Add loan terms (rate, tenor, frequency) to see a preview, or activate to generate the schedule.</p>
        )}
      </div>
    )
  }

  return (
    <div>
      {/* Next due banner */}
      {stats?.nextDue && (() => {
        const expected = stats.nextDue.expectedAmount
        const paid = stats.nextDue.actualAmountPaid ?? 0
        const remaining = Math.max(expected - paid, 0)
        const isPartial = paid > 0 && paid < expected
        return (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
              <div>
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  {stats.nextDue.status === 'OVERDUE' ? 'Next payment overdue' : 'Next payment due'}
                </p>
                <p className="text-[11.5px] text-muted-foreground">
                  Period {stats.nextDue.periodNumber} · Due {formatDate(stats.nextDue.dueDate)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-base font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                {formatCurrency(remaining, currency)}
              </p>
              {isPartial && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(paid, currency)} of {formatCurrency(expected, currency)} paid
                </p>
              )}
            </div>
          </div>
        )
      })()}

      {/* Toolbar */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[13px]">
          <span className="font-medium">{repayments.length} periods</span>
          {stats && (
            <span className="text-muted-foreground">
              · {stats.paid} paid
              {stats.overdue > 0 && ` · ${stats.overdue} overdue`}
            </span>
          )}
        </div>
      </div>

      {/* Schedule table */}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b bg-muted">
              <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 40 }}>#</th>
              <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Due date</th>
              <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Expected</th>
              <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Paid</th>
              <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Variance</th>
              <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Balance</th>
              <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Status</th>
            </tr>
          </thead>
          <tbody>
            {repayments.map((entry) => {
              const variance = entry.actualAmountPaid != null ? entry.actualAmountPaid - entry.expectedAmount : null
              const isOverdue = entry.status === 'OVERDUE'
              const isPaid = entry.status === 'PAID'
              return (
                <tr
                  key={entry.id}
                  className={`border-b last:border-0 ${
                    isOverdue ? 'bg-destructive/5' : isPaid ? 'opacity-60' : 'hover:bg-muted/30'
                  }`}
                >
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted-foreground">{entry.periodNumber}</td>
                  <td className="px-3.5 py-2.5">{formatDate(entry.dueDate)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums">{formatCurrency(entry.expectedAmount, currency)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums">
                    {entry.actualAmountPaid != null ? formatCurrency(entry.actualAmountPaid, currency) : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-xs tabular-nums">
                    {variance != null ? (
                      <span className={variance >= 0 ? 'text-emerald-600' : 'text-destructive'}>
                        {variance >= 0 ? '+' : ''}{formatCurrency(variance, currency)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                    {formatCurrency(entry.outstandingBalance, currency)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <StatusBadge status={entry.status} variant="repayment" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
