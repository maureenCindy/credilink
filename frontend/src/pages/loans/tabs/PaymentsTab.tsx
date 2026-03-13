import { useMemo } from 'react'
import type { RepaymentScheduleEntry } from '@/types/loan.types'
import { StatusBadge } from '@/components/common/StatusBadge'

interface PaymentsTabProps {
  repayments: RepaymentScheduleEntry[]
  currency: string
  fmtCurrency: (amount: number, currency: string) => string
  fmtDate: (dateStr: string) => string
}

export function PaymentsTab({ repayments, currency, fmtCurrency, fmtDate }: PaymentsTabProps) {
  const paidEntries = repayments.filter((r) => r.actualAmountPaid != null)
  const totalReceived = repayments.reduce((s, r) => s + (r.actualAmountPaid ?? 0), 0)
  const totalExpected = repayments.reduce((s, r) => s + r.expectedAmount, 0)

  const varianceSummary = useMemo(() => {
    if (!paidEntries.length) return null
    const totalPaidExpected = paidEntries.reduce((s, r) => s + r.expectedAmount, 0)
    const totalPaidActual = paidEntries.reduce((s, r) => s + (r.actualAmountPaid ?? 0), 0)
    const variance = totalPaidActual - totalPaidExpected
    return { variance, totalPaidExpected, totalPaidActual }
  }, [paidEntries])

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[15px] font-semibold">Payment history</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {paidEntries.length} payments · {fmtCurrency(totalReceived, currency)} total received
            {totalExpected > 0 && ` of ${fmtCurrency(totalExpected, currency)} expected`}
          </p>
        </div>
      </div>

      {/* Variance summary */}
      {varianceSummary && (
        <div className="mb-4 grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">Expected (paid periods)</p>
            <p className="mt-0.5 text-[14px] font-semibold tabular-nums">
              {fmtCurrency(varianceSummary.totalPaidExpected, currency)}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">Actual received</p>
            <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-emerald-600">
              {fmtCurrency(varianceSummary.totalPaidActual, currency)}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">Net variance</p>
            <p className={`mt-0.5 text-[14px] font-semibold tabular-nums ${
              varianceSummary.variance >= 0 ? 'text-emerald-600' : 'text-destructive'
            }`}>
              {varianceSummary.variance >= 0 ? '+' : ''}{fmtCurrency(varianceSummary.variance, currency)}
            </p>
          </div>
        </div>
      )}

      {paidEntries.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <p className="text-muted-foreground">No payments recorded yet.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {paidEntries.map((entry) => (
            <div key={entry.id} className="overflow-hidden rounded-lg border transition-colors hover:border-border/80">
              <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[12.5px] text-muted-foreground">Period {entry.periodNumber}</span>
                  <span className="text-[13px] font-semibold tabular-nums">{fmtCurrency(entry.actualAmountPaid!, currency)}</span>
                </div>
                <StatusBadge status={entry.status} variant="repayment" />
              </div>
              <div className="grid grid-cols-3 gap-3 px-4 py-3">
                <div>
                  <p className="text-[11px] text-muted-foreground">Due date</p>
                  <p className="text-[13px] font-medium">{fmtDate(entry.dueDate)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Payment date</p>
                  <p className="text-[13px] font-medium">{entry.paymentDate ? fmtDate(entry.paymentDate) : '—'}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Expected</p>
                  <p className="text-[13px] font-medium tabular-nums">{fmtCurrency(entry.expectedAmount, currency)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
