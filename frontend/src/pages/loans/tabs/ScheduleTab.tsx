import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Download, Eye } from 'lucide-react'
import type { Loan, RepaymentScheduleEntry, RepaymentStatus } from '@/types/loan.types'
import { loansApi } from '@/api/loans.api'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatAmount, formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { usePermissions } from '@/providers/PermissionProvider'
import { cn } from '@/lib/utils'

interface ScheduleTabProps {
  repayments: RepaymentScheduleEntry[]
  repaymentsLoading: boolean
  currency: string
  loanStatus: string
  loan?: Loan
}

// Filter chips drive the status filter on the schedule table. "All" is the default; the
// other chips light up only when there are matching rows. ACTIVE-state schedules can run
// to dozens of periods, so giving the user a one-click cut helps them focus.
type StatusFilter = 'all' | 'overdue' | 'partial' | 'pending' | 'paid'

export function ScheduleTab({
  repayments,
  repaymentsLoading,
  currency,
  loanStatus,
  loan,
}: ScheduleTabProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [downloadingStatement, setDownloadingStatement] = useState(false)
  // Statement is a privileged document — it bundles loan terms, lender contact, and the full
  // payment ledger. Only show the button when the user has the same fidelity end-to-end:
  // full field-tier on each of loans / lenders / payments, *and* entity access on lenders +
  // payments. Without the lenders+payments field-tier check, a role with `lenders` enabled
  // but specific fields hidden (e.g. phone) could download a PDF containing those fields.
  // Mirrors the backend gate exactly so a hidden button = 403 — no half-allowed downloads.
  const { canSeeField, canAccess } = usePermissions()
  const canDownloadStatement =
    canSeeField('loans', 'full')
    && canAccess('lenders') && canSeeField('lenders', 'full')
    && canAccess('payments') && canSeeField('payments', 'full')

  const stats = useMemo(() => {
    if (!repayments.length) return null
    const paid = repayments.filter((r) => r.status === 'PAID').length
    const partial = repayments.filter((r) => r.status === 'PARTIAL').length
    const pending = repayments.filter((r) => r.status === 'PENDING').length
    const overdue = repayments.filter((r) => r.status === 'OVERDUE').length
    // Find the *earliest* unpaid entry — sort by due date first so partials on early periods win.
    const nextDue = [...repayments]
      .filter((r) => r.status === 'OVERDUE' || r.status === 'PENDING' || r.status === 'PARTIAL')
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())[0]
    return { paid, partial, pending, overdue, nextDue }
  }, [repayments])

  // Apply the status filter. Each chip maps to a single RepaymentStatus value; "all" leaves
  // the list intact. Computed lazily so we don't re-sort the underlying array.
  const filteredRows = useMemo(() => {
    if (statusFilter === 'all') return repayments
    const match: Record<Exclude<StatusFilter, 'all'>, RepaymentStatus> = {
      overdue: 'OVERDUE', partial: 'PARTIAL', pending: 'PENDING', paid: 'PAID',
    }
    return repayments.filter((r) => r.status === match[statusFilter])
  }, [repayments, statusFilter])

  // Statement download — backend renders a branded PDF by default (the document format users
  // share with lenders/regulators). Triggered as a blob so the browser saves it; the filename
  // we supply is a fallback — server-side Content-Disposition wins when the browser honors it.
  const handleDownloadStatement = async () => {
    if (!loan?.id) return
    setDownloadingStatement(true)
    try {
      const response = await loansApi.getStatement(loan.id)
      const url = URL.createObjectURL(response.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `${loan.loanCode ?? 'loan'}-statement.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download statement')
    } finally {
      setDownloadingStatement(false)
    }
  }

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
        <p className="mb-2 text-[11px] text-muted-foreground">All amounts in {currency}</p>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b bg-muted">
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 40 }}>#</th>
                <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Due date</th>
                <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Principal</th>
                <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Interest</th>
                <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Balance</th>
              </tr>
            </thead>
            <tbody>
              {previewEntries.map((e) => (
                <tr key={e.periodNumber} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-3 py-2 font-mono text-[11.5px] text-muted-foreground">{e.periodNumber}</td>
                  <td className="px-3 py-2">{formatDate(e.dueDate)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatAmount(e.totalDue)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatAmount(e.principalDue)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatAmount(e.interestDue)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatAmount(e.outstandingBalance)}</td>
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

      {/* Currency caption — establishes the unit once so we can drop the symbol from every
          numeric cell below. Saves enough column width to fit Principal+Interest splits
          without horizontal scroll on standard laptop screens. */}
      <p className="mb-2 text-[11px] text-muted-foreground">All amounts in {currency}</p>

      {/* Toolbar — status filter chips on the left, statement download on the right. The
          filter only renders chips for non-empty buckets so the user isn't offered "Paid (0)"
          on a fresh schedule. Statement uses the existing CSV endpoint; ACTIVE/CLOSED only
          since DRAFT has no real schedule. */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip
            label={`All${repayments.length ? ` · ${repayments.length}` : ''}`}
            active={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
          />
          {stats && stats.overdue > 0 && (
            <FilterChip label={`Overdue · ${stats.overdue}`} active={statusFilter === 'overdue'} onClick={() => setStatusFilter('overdue')} tone="red" />
          )}
          {stats && stats.partial > 0 && (
            <FilterChip label={`Partial · ${stats.partial}`} active={statusFilter === 'partial'} onClick={() => setStatusFilter('partial')} tone="amber" />
          )}
          {stats && stats.pending > 0 && (
            <FilterChip label={`Pending · ${stats.pending}`} active={statusFilter === 'pending'} onClick={() => setStatusFilter('pending')} />
          )}
          {stats && stats.paid > 0 && (
            <FilterChip label={`Paid · ${stats.paid}`} active={statusFilter === 'paid'} onClick={() => setStatusFilter('paid')} tone="emerald" />
          )}
        </div>
        {(loanStatus === 'ACTIVE' || loanStatus === 'CLOSED') && loan?.id && canDownloadStatement && (
          <button
            type="button"
            onClick={handleDownloadStatement}
            disabled={downloadingStatement}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            {downloadingStatement ? 'Preparing…' : 'Download statement'}
          </button>
        )}
      </div>

      {/* Schedule table — Principal/Interest columns added for parity with the DRAFT preview;
          accountants and auditors expect the split. Row tinting now distinguishes OVERDUE
          (red), PARTIAL (amber), WAIVED (muted+strike), and PAID (faded). */}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b bg-muted">
              <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground" style={{ width: 40 }}>#</th>
              <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Due date</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Expected</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Principal</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Interest</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Paid</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Variance</th>
              <th className="px-3 py-2 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Balance</th>
              <th className="px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3.5 py-8 text-center text-xs text-muted-foreground">
                  No periods match this filter.
                </td>
              </tr>
            ) : filteredRows.map((entry) => {
              const variance = entry.actualAmountPaid != null ? entry.actualAmountPaid - entry.expectedAmount : null
              const rowClass = cn(
                'border-b last:border-0',
                entry.status === 'OVERDUE' && 'bg-destructive/5',
                entry.status === 'PARTIAL' && 'bg-amber-50/60 dark:bg-amber-950/20',
                entry.status === 'WAIVED' && 'opacity-50 line-through',
                entry.status === 'PAID' && 'opacity-60',
                (entry.status === 'PENDING' || entry.status === 'OVERDUE' || entry.status === 'PARTIAL') && 'hover:bg-muted/30',
              )
              return (
                <tr key={entry.id} className={rowClass}>
                  <td className="px-3 py-2 font-mono text-[11.5px] text-muted-foreground">{entry.periodNumber}</td>
                  <td className="px-3 py-2">{formatDate(entry.dueDate)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatAmount(entry.expectedAmount)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {entry.principalDue != null ? formatAmount(entry.principalDue) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {entry.interestDue != null ? formatAmount(entry.interestDue) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {entry.actualAmountPaid != null ? formatAmount(entry.actualAmountPaid) : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-3 py-2 text-right text-xs tabular-nums">
                    {variance != null ? (
                      <span className={variance >= 0 ? 'text-emerald-600' : 'text-destructive'}>
                        {variance >= 0 ? '+' : ''}{formatAmount(variance)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatAmount(entry.outstandingBalance)}
                  </td>
                  <td className="px-3 py-2">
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

// Small chip used by the status filter row. `tone` adds a colored accent so OVERDUE / PARTIAL
// chips read as the kind of attention they deserve at a glance.
function FilterChip({
  label, active, onClick, tone,
}: {
  label: string
  active: boolean
  onClick: () => void
  tone?: 'red' | 'amber' | 'emerald'
}) {
  const toneClass =
    tone === 'red' ? 'border-red-300 text-red-700 dark:border-red-800 dark:text-red-400' :
    tone === 'amber' ? 'border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-400' :
    tone === 'emerald' ? 'border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400' :
    ''
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-7 items-center rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
        active
          ? 'border-primary bg-primary/10 text-primary'
          : cn('bg-background hover:bg-muted', toneClass),
      )}
    >
      {label}
    </button>
  )
}
