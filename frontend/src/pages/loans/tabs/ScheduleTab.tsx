import { useMemo } from 'react'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import { StatusBadge } from '@/components/common/StatusBadge'

interface ScheduleTabProps {
  repayments: RepaymentScheduleEntry[]
  repaymentsLoading: boolean
  currency: string
  loanStatus: string
  fmtCurrency: (amount: number, currency: string) => string
  fmtDate: (dateStr: string) => string
  onRecordPayment?: (entry: RepaymentScheduleEntry) => void
}

export function ScheduleTab({
  repayments,
  repaymentsLoading,
  currency,
  loanStatus,
  fmtCurrency,
  fmtDate,
  onRecordPayment,
}: ScheduleTabProps) {
  const stats = useMemo(() => {
    if (!repayments.length) return null
    const paid = repayments.filter((r) => r.status === 'PAID').length
    const overdue = repayments.filter((r) => r.status === 'OVERDUE').length
    const nextDue = repayments.find((r) => r.status === 'OVERDUE' || r.status === 'PENDING')
    return { paid, overdue, nextDue }
  }, [repayments])

  if (repaymentsLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
    )
  }

  if (repayments.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-12 text-center">
        <p className="text-muted-foreground">No repayment schedule generated yet.</p>
        {loanStatus === 'DRAFT' && (
          <p className="mt-1 text-xs text-muted-foreground">Activate the loan to generate the schedule.</p>
        )}
      </div>
    )
  }

  return (
    <div>
      {/* Next due banner */}
      {stats?.nextDue && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            <div>
              <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                {stats.nextDue.status === 'OVERDUE' ? 'Next payment overdue' : 'Next payment due'}
              </p>
              <p className="text-[11.5px] text-muted-foreground">
                Period {stats.nextDue.periodNumber} · Due {fmtDate(stats.nextDue.dueDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-base font-semibold tabular-nums text-amber-800 dark:text-amber-300">
              {fmtCurrency(stats.nextDue.expectedAmount, currency)}
            </p>
            {onRecordPayment && (stats.nextDue.status === 'OVERDUE' || stats.nextDue.status === 'PENDING') && (
              <button
                onClick={() => onRecordPayment(stats.nextDue!)}
                className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-500"
              >
                Record payment
              </button>
            )}
          </div>
        </div>
      )}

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
      <div className="overflow-hidden rounded-lg border">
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
              {onRecordPayment && (
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 80 }} />
              )}
            </tr>
          </thead>
          <tbody>
            {repayments.map((entry) => {
              const variance = entry.actualAmountPaid != null ? entry.actualAmountPaid - entry.expectedAmount : null
              const isOverdue = entry.status === 'OVERDUE'
              const isPaid = entry.status === 'PAID'
              const canPay = onRecordPayment && (entry.status === 'OVERDUE' || entry.status === 'PENDING' || entry.status === 'PARTIAL')
              return (
                <tr
                  key={entry.id}
                  className={`border-b last:border-0 ${
                    isOverdue ? 'bg-destructive/5' : isPaid ? 'opacity-60' : 'hover:bg-muted/30'
                  }`}
                >
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted-foreground">{entry.periodNumber}</td>
                  <td className="px-3.5 py-2.5">{fmtDate(entry.dueDate)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums">{fmtCurrency(entry.expectedAmount, currency)}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums">
                    {entry.actualAmountPaid != null ? fmtCurrency(entry.actualAmountPaid, currency) : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-xs tabular-nums">
                    {variance != null ? (
                      <span className={variance >= 0 ? 'text-emerald-600' : 'text-destructive'}>
                        {variance >= 0 ? '+' : ''}{fmtCurrency(variance, currency)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                    {fmtCurrency(entry.outstandingBalance, currency)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <StatusBadge status={entry.status} variant="repayment" />
                  </td>
                  {onRecordPayment && (
                    <td className="px-3.5 py-2.5 text-right">
                      {canPay && (
                        <button
                          onClick={() => onRecordPayment(entry)}
                          className="rounded px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                        >
                          Pay
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
