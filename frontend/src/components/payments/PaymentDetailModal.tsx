import { toast } from 'sonner'
import { Download, FileText, X } from 'lucide-react'
import { paymentsApi } from '@/api/payments.api'
import { formatCurrency } from '@/lib/format'
import { formatDate, formatDateTime } from '@/lib/date'
import type { Payment } from '@/types/payment.types'

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Money',
  CASH: 'Cash',
  OTHER: 'Other',
}

// Status pill class + label per PaymentStatus. Recorded/Verified are the normal "this counts"
// states (green); Disputed is red because it doesn't credit the schedule and warrants review;
// Pending Verification is amber for the rare back-office path. Previous code hardcoded "Paid"
// regardless of status, mislabeling DISPUTED rows as paid.
const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  RECORDED:             { label: 'Recorded',  cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' },
  VERIFIED:             { label: 'Verified',  cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400' },
  PENDING_VERIFICATION: { label: 'Pending',   cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400' },
  DISPUTED:             { label: 'Disputed',  cls: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400' },
}

interface Props {
  payment: Payment
  currency: string
  onClose: () => void
}

export function PaymentDetailModal({ payment, currency, onClose }: Props) {
  const amount = Number(payment.amount)
  const periods = payment.allocations && payment.allocations.length > 0
    ? payment.allocations.map((a) => a.periodNumber ?? '?')
    : payment.periodNumber != null ? [payment.periodNumber] : []

  async function handleDownloadProof() {
    try {
      const res = await paymentsApi.downloadProof(payment.id)
      const contentDisposition = res.headers['content-disposition']
      const fileName = contentDisposition
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '') ?? 'proof'
        : 'proof'
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download proof')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b pb-3">
          <div>
            <h3 className="text-base font-semibold">Payment details</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Recorded {formatDateTime(payment.createdAt)}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Hero: amount + actual status. The pill drives off payment.status so DISPUTED rows
            don't masquerade as Paid. Falls back to the raw status string for any future enum
            values we haven't styled yet. */}
        <div className="mt-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Amount paid</p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">{formatCurrency(amount, currency)}</p>
          </div>
          {(() => {
            const style = STATUS_STYLE[payment.status]
            const cls = style?.cls ?? 'bg-muted text-muted-foreground'
            const label = style?.label ?? payment.status
            return (
              <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider ${cls}`}>
                {label}
              </span>
            )
          })()}
        </div>

        {/* Allocations breakdown */}
        {payment.allocations && payment.allocations.length > 1 && (
          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Applied to</p>
            <ul className="mt-2 space-y-1.5 rounded-md border bg-muted/20 p-2 text-xs">
              {payment.allocations.map((a) => (
                <li key={a.repaymentScheduleId} className="flex items-center justify-between">
                  <span className="text-muted-foreground">Period {a.periodNumber ?? '?'}</span>
                  <span className="font-medium tabular-nums">{formatCurrency(parseFloat(a.amount), currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Detail rows */}
        <div className="mt-4 space-y-2 text-sm">
          {periods.length > 0 && periods.length <= 1 && (
            <Row label="Period" value={periods[0].toString()} />
          )}
          {periods.length > 1 && (
            <Row label="Periods covered" value={periods.join(', ')} />
          )}
          <Row label="Payment date" value={formatDate(payment.paymentDate)} />
          <Row
            label="Method"
            value={payment.paymentMethod ? METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod : '—'}
          />
          <Row
            label="Reference"
            value={payment.paymentReference || '—'}
            mono={!!payment.paymentReference}
          />
          <Row label="Recorded by" value={payment.recordedByName ?? '—'} />
        </div>

        {/* Proof */}
        <div className="mt-4 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Proof of payment</p>
          {payment.proofOfPaymentPath ? (
            <button
              onClick={handleDownloadProof}
              className="flex w-full items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted"
            >
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1 truncate text-left text-foreground">Attached</span>
              <Download className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">No proof file attached.</p>
          )}
        </div>

        <div className="mt-5 flex justify-end border-t pt-3">
          <button onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b pb-2 last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={mono ? 'font-mono text-[12.5px]' : 'font-medium'}>{value}</span>
    </div>
  )
}
