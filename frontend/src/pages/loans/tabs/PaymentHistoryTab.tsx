import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { paymentsApi } from '@/api/payments.api'
import { queryKeys } from '@/lib/query-keys'
import { formatCurrency } from '@/lib/format'
import { Download, FileText, Receipt } from 'lucide-react'
import { cn } from '@/lib/utils'

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Money',
  CASH: 'Cash',
  OTHER: 'Other',
}

interface PaymentHistoryTabProps {
  loanId: string
  currency: string
}

export function PaymentHistoryTab({ loanId, currency }: PaymentHistoryTabProps) {
  const { data: paymentsData, isLoading } = useQuery({
    queryKey: [...queryKeys.payments.all, 'loan', loanId],
    queryFn: () => paymentsApi.getByLoan(loanId).then((r) => r.data),
  })

  const payments = paymentsData?.data ?? []
  const totalRecorded = payments.reduce((s, p) => s + Number(p.amount), 0)
  const approvedTotal = payments
    .filter((p) => p.status === 'VERIFIED')
    .reduce((s, p) => s + Number(p.amount), 0)
  const pendingCount = payments.filter((p) => p.status === 'PENDING_VERIFICATION').length

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  const fmtDateTime = (dateStr: string) => {
    const d = new Date(dateStr)
    return (
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    )
  }

  async function handleDownloadProof(paymentId: string) {
    try {
      const res = await paymentsApi.downloadProof(paymentId)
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
      toast.error('Failed to download payment proof')
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
        ))}
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[15px] font-semibold">Payment history</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {payments.length} transaction{payments.length !== 1 ? 's' : ''}
            {approvedTotal > 0 && ` · ${formatCurrency(approvedTotal, currency)} approved`}
            {pendingCount > 0 && ` · ${pendingCount} pending`}
          </p>
        </div>
      </div>

      {/* Summary cards */}
      {payments.length > 0 && (
        <div className="mb-4 grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">Total recorded</p>
            <p className="mt-0.5 text-[14px] font-semibold tabular-nums">
              {formatCurrency(totalRecorded, currency)}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">Approved</p>
            <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(approvedTotal, currency)}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">Pending approval</p>
            <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {pendingCount}
            </p>
          </div>
        </div>
      )}

      {/* Payment table */}
      {payments.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <Receipt className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b bg-muted">
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Period
                </th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Payment date
                </th>
                <th className="px-3.5 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Amount
                </th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Method
                </th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Txn reference
                </th>
                <th className="px-3.5 py-2.5 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Proof
                </th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Status
                </th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Recorded by
                </th>
                <th className="px-3.5 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Date recorded
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted-foreground">
                    {payment.periodNumber ?? '—'}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {fmtDate(payment.paymentDate)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-medium tabular-nums">
                    {formatCurrency(Number(payment.amount), currency)}
                  </td>
                  <td className="px-3.5 py-2.5 text-muted-foreground">
                    {payment.paymentMethod ? METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod : '—'}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {payment.paymentReference ? (
                      <span className="font-mono text-[11.5px]">{payment.paymentReference}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-center">
                    {payment.proofOfPaymentPath ? (
                      <button
                        onClick={() => handleDownloadProof(payment.id)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                        title="Download proof"
                      >
                        <FileText className="h-3 w-3" />
                        <Download className="h-3 w-3" />
                      </button>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={cn(
                        'inline-block rounded-full px-2 py-px text-[10px] font-medium',
                        payment.status === 'VERIFIED' && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
                        payment.status === 'PENDING_VERIFICATION' && 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
                        payment.status === 'DISPUTED' && 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300',
                      )}
                    >
                      {payment.status === 'PENDING_VERIFICATION' ? 'Pending' : payment.status === 'VERIFIED' ? 'Approved' : 'Rejected'}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-muted-foreground">
                    {payment.recordedByName ?? '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-muted-foreground">
                    {fmtDateTime(payment.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
