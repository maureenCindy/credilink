import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePermissions } from '@/providers/PermissionProvider'
import { useFieldVisibility } from '@mpofusindie/iam-react'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/format'
import { formatDate } from '@/lib/date'
import { ArrowRight, CalendarClock, Info } from 'lucide-react'
import type { Loan, RepaymentScheduleEntry } from '@/types/loan.types'

// Same gating rule the CreateLoan dropdown applies: name visible only when at least one of
// the first/surname tiers is visible. When both are hidden the user falls back to the lender
// code (always-visible identifier). Returns the label to display as the lender card primary.
function useLenderDisplay(loan: Loan): { primary: string; secondary?: string } {
  const { state: firstVis } = useFieldVisibility('lenders', 'firstName')
  const { state: surnameVis } = useFieldVisibility('lenders', 'surname')
  const code = loan.lenderCode || 'Unknown'
  const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
  if (!nameVisible || !loan.lenderName) {
    return { primary: code }
  }
  return { primary: loan.lenderName, secondary: code }
}

// ── Helpers ──

function fmtInterestModel(loan: Loan): string | null {
  if (loan.interestModel) {
    const legacy: Record<string, string> = {
      COMPOUNDED_BULLET: 'Compounded bullet',
      NON_COMPOUND_MONTHLY: 'Non-compound monthly',
      NON_COMPOUND_BULLET: 'Non-compound bullet',
    }
    return legacy[loan.interestModel] ?? loan.interestModel
  }
  const method = loan.interestModelSnapshot?.interestMethod as string | undefined
  const compounding = loan.interestModelSnapshot?.compoundingFrequency as string | undefined
  if (!method) return null
  const m = method.charAt(0) + method.slice(1).toLowerCase()
  if (method === 'COMPOUND' && compounding) return `${m} · ${compounding.toLowerCase()}`
  return m
}

function titleCase(s: string): string {
  return s.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
}

function fmtRepaymentType(loan: Loan): string | null {
  const t = loan.repaymentModelSnapshot?.principalPaymentType as string | undefined
  if (!t) return null
  // BULLET shows up here in two contexts:
  //   • paired with frequency=BULLET → "one payment at maturity" (the canonical use)
  //   • paired with periodic frequency on legacy data → semantically interest-only
  // Either way "Lump sum at maturity" reads correctly: the principal arrives in one chunk
  // at the end. For the legacy case, the user's reading lines up with INTEREST_ONLY.
  const labels: Record<string, string> = {
    AMORTIZED: 'Amortized',
    EQUAL_PRINCIPAL: 'Equal principal',
    BULLET: 'Lump sum at maturity',
    INTEREST_ONLY: 'Interest-only',
  }
  return labels[t] ?? titleCase(t)
}

function safeDateMs(dateStr: string): number | null {
  if (!dateStr || dateStr.includes('*')) return null
  const ms = new Date(dateStr).getTime()
  return isNaN(ms) ? null : ms
}

function daysOverdue(maturityDate: string, status: string): number | null {
  if (status !== 'ACTIVE') return null
  const ms = safeDateMs(maturityDate)
  if (!ms) return null
  const diff = Date.now() - ms
  if (diff <= 0) return null
  return Math.floor(diff / (1000 * 60 * 60 * 24))
}

function daysToMaturity(maturityDate: string): number | null {
  const ms = safeDateMs(maturityDate)
  if (!ms) return null
  return Math.ceil((ms - Date.now()) / (1000 * 60 * 60 * 24))
}

/** Format rate string: "12.000000" → "12", "8.500000" → "8.5" */
function fmtRate(rate: string): string {
  const n = parseFloat(rate)
  if (isNaN(n)) return rate
  return n % 1 === 0 ? n.toFixed(0) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function initials(name: string): string {
  return name
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

// ── Sub-components ──

function SidebarLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('mb-3 text-[10px] font-medium uppercase tracking-widest text-muted-foreground', className)}>
      {children}
    </p>
  )
}

function MetricCard({ label, value, accent, info }: {
  label: string
  value: ReactNode
  accent: 'primary' | 'violet' | 'amber' | 'emerald'
  info?: string
}) {
  const accentColors = {
    primary: 'bg-primary',
    violet: 'bg-violet-500',
    amber: 'bg-amber-500',
    emerald: 'bg-emerald-500',
  }
  const [open, setOpen] = useState(false)

  return (
    <div className="relative rounded-xl border p-3">
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
        <div className={cn('absolute left-0 right-0 top-0 h-0.5', accentColors[accent])} />
      </div>
      <div className="relative mb-1 flex items-center gap-1">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        {info && (
          <span className="relative inline-flex">
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); setOpen((o) => !o) }}
              onMouseEnter={() => setOpen(true)}
              onMouseLeave={() => setOpen(false)}
              className="inline-flex items-center justify-center rounded-full text-muted-foreground/50 hover:text-muted-foreground"
              aria-label={`What is ${label}?`}
            >
              <Info className="h-3 w-3" />
            </button>
            {open && (
              <div className="absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-lg border bg-popover p-3 text-[11px] leading-snug text-foreground shadow-lg">
                {info}
                <div className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-border" />
              </div>
            )}
          </span>
        )}
      </div>
      <p className="text-[15px] font-light tabular-nums leading-none tracking-tight">{value}</p>
    </div>
  )
}

function DetailRow({ label, value, mono, info }: { label: string; value: string; mono?: boolean; info?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative flex items-center justify-between border-b border-border py-2.5 last:border-0">
      <span className="flex items-center gap-1 text-sm text-muted-foreground">
        {label}
        {info && (
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); setOpen((o) => !o) }}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            className="inline-flex items-center justify-center rounded-full text-muted-foreground/50 hover:text-muted-foreground"
            aria-label={`What is ${label}?`}
          >
            <Info className="h-3 w-3" />
          </button>
        )}
      </span>
      <span className={cn('text-sm font-medium', mono && 'font-mono')}>{value}</span>
      {info && open && (
        <div className="absolute bottom-full left-0 right-0 z-50 mb-2 rounded-lg border bg-popover p-3 text-[11px] leading-snug text-foreground shadow-lg">
          {info}
          <div className="absolute left-3 top-full border-4 border-transparent border-t-border" />
        </div>
      )}
    </div>
  )
}

/**
 * Compact horizontal "key facts" strip for mobile. Replaces the full sidebar on small screens
 * so the user reaches the schedule tabs without scrolling past 9 stacked sections. Shows the
 * 4 most-needed facts; the full sidebar is still reachable on `lg+` screens.
 *
 * Each card is a real button — taps jump to the relevant tab so users can drill in without
 * hunting through the sidebar's deeper sections.
 */
export function MobileKeyFacts({ loan, nextPayment, scheduleStats, onTabSelect }: {
  loan: Loan
  nextPayment: RepaymentScheduleEntry | null
  scheduleStats: { paid: number; overdue: number; totalPaid: number; totalExpected: number; progressPct: number } | null
  onTabSelect: (tab: 'schedule' | 'payment-history') => void
}) {
  const { canAccess } = usePermissions()
  const isActive = loan.status === 'ACTIVE'
  const isDraft = loan.status === 'DRAFT'
  const overdueDays = daysOverdue(loan.maturityDate, loan.status)
  const dtm = daysToMaturity(loan.maturityDate)
  const interestLabel = fmtInterestModel(loan)

  return (
    <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden" role="list" aria-label="Loan key facts">
      <KeyFactCard
        label="Principal"
        value={formatCurrency(loan.principalAmount, loan.currency, 0)}
        onClick={() => onTabSelect('schedule')}
      />

      {/* DRAFT-only: surface Lender + Interest type so the strip isn't a near-empty
          Principal+Term row when the loan hasn't been activated yet. Hidden for users without
          `lenders` access. Value matches the desktop card's rule — full name when first/
          surname tiers are visible, lender code otherwise. */}
      {isDraft && loan.lenderCode && canAccess('lenders') && (
        <MobileLenderFact loan={loan} />
      )}
      {isDraft && interestLabel && (
        <KeyFactCard
          label="Interest"
          value={interestLabel}
        />
      )}

      {isActive && scheduleStats && (
        <KeyFactCard
          label="Progress"
          value={`${scheduleStats.progressPct.toFixed(0)}%`}
          tone={scheduleStats.progressPct >= 75 ? 'emerald' : scheduleStats.progressPct >= 25 ? 'primary' : 'muted'}
          onClick={() => onTabSelect('schedule')}
        />
      )}
      {isActive && nextPayment && (
        <KeyFactCard
          label={nextPayment.status === 'OVERDUE' ? 'Overdue' : 'Next due'}
          value={formatCurrency(
            Math.max(parseFloat(String(nextPayment.expectedAmount)) - parseFloat(String(nextPayment.actualAmountPaid ?? 0)), 0),
            loan.currency,
            0,
          )}
          subtitle={formatDate(nextPayment.dueDate)}
          tone={nextPayment.status === 'OVERDUE' ? 'red' : 'primary'}
          onClick={() => onTabSelect('payment-history')}
        />
      )}
      <KeyFactCard
        label={overdueDays ? 'Past maturity' : isActive ? 'Maturity' : 'Loan term'}
        value={
          overdueDays ? `${overdueDays}d`
            : isActive && dtm != null ? `${Math.max(0, dtm)}d`
              : loan.tenorMonths ? `${parseFloat(loan.tenorMonths)} mo`
                : '—'
        }
        subtitle={isActive ? formatDate(loan.maturityDate) : undefined}
        tone={overdueDays ? 'red' : 'primary'}
      />
    </div>
  )
}

function KeyFactCard({ label, value, subtitle, tone = 'primary', onClick }: {
  label: string
  value: string
  subtitle?: string
  tone?: 'primary' | 'emerald' | 'red' | 'muted'
  onClick?: () => void
}) {
  const accent = tone === 'red' ? 'bg-red-500'
    : tone === 'emerald' ? 'bg-emerald-500'
    : tone === 'muted' ? 'bg-muted-foreground/40'
    : 'bg-primary'
  const Wrapper = onClick ? 'button' : 'div'
  return (
    <Wrapper
      role="listitem"
      onClick={onClick}
      className={cn(
        'relative shrink-0 overflow-hidden rounded-xl border bg-card px-3 py-2.5 text-left',
        onClick && 'transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      <div className={cn('absolute left-0 right-0 top-0 h-0.5', accent)} aria-hidden="true" />
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn('mt-0.5 text-sm font-semibold tabular-nums', tone === 'red' && 'text-destructive')}>{value}</p>
      {subtitle && <p className="text-[10px] text-muted-foreground">{subtitle}</p>}
    </Wrapper>
  )
}

// ── Main sidebar component ──

interface LoanDetailSidebarProps {
  loan: Loan
  nextPayment: RepaymentScheduleEntry | null
  scheduleStats: {
    paid: number
    overdue: number
    totalPaid: number
    totalExpected: number
    progressPct: number
  } | null
}

export function LoanDetailSidebar({ loan, nextPayment, scheduleStats }: LoanDetailSidebarProps) {
  const navigate = useNavigate()
  const { isFieldVisible, canAccess } = usePermissions()

  const overdueDays = daysOverdue(loan.maturityDate, loan.status)
  const dtm = daysToMaturity(loan.maturityDate)
  const currency = loan.currency
  const isActive = loan.status === 'ACTIVE'
  const isDraft = loan.status === 'DRAFT'

  // For DRAFT loans, the backend includes a `projectedCost` computed by the same engine
  // that runs at activation. Use it as a fallback for the metric cards.
  const projected = isDraft ? loan.projectedCost : null
  const maturityAmount = loan.maturityAmount ?? projected?.maturityAmount ?? null
  const totalInterest = loan.totalInterest ?? projected?.totalInterest ?? null
  const monthlyRepayment = loan.monthlyRepayment ?? projected?.periodicRepayment ?? null
  const effectiveRate = loan.effectiveRate
    ?? (projected?.effectiveRate ? String(parseFloat(projected.effectiveRate) * 100) : null)
  const interestModelLabel = fmtInterestModel(loan)

  return (
    <>
      {/* Hero — status badge lives in the page <h1> next to the loan code; we don't repeat it
          here so the user only sees one source of truth for the loan's lifecycle state. */}
      <div className="border-b px-5 pb-5 pt-5">
        <div className="grid grid-cols-3 gap-2">
          <div className="relative overflow-hidden rounded-lg border px-2.5 py-2">
            <div className="absolute left-0 right-0 top-0 h-0.5 bg-primary" />
            <p className="text-[10px] text-muted-foreground">Start date</p>
            <p className="text-[12px] font-medium">{isFieldVisible('loans', 'disbursementDate') && loan.disbursementDate ? formatDate(loan.disbursementDate) : '—'}</p>
          </div>
          <div className="relative overflow-hidden rounded-lg border px-2.5 py-2">
            <div className={cn('absolute left-0 right-0 top-0 h-0.5', overdueDays ? 'bg-red-500' : 'bg-violet-500')} />
            <p className="text-[10px] text-muted-foreground">Maturity</p>
            <p className={cn('text-[12px] font-medium', overdueDays && 'text-destructive')}>
              {isFieldVisible('loans', 'maturityDate') && loan.maturityDate ? formatDate(loan.maturityDate) : '—'}
            </p>
          </div>
          {/* Third tile splits cleanly by state instead of cramming three meanings into one slot:
              DRAFT → "Loan term" (the agreed-on duration), ACTIVE+overdue → "Overdue", ACTIVE → "Days left". */}
          {(() => {
            const tone = overdueDays ? 'red' : isDraft ? 'primary' : 'emerald'
            const label = overdueDays ? 'Overdue' : isDraft ? 'Loan term' : 'Days left'
            const value = overdueDays
              ? `${overdueDays}d`
              : isDraft
                ? loan.tenorDays != null
                  ? `${loan.tenorDays}d`
                  : (loan.tenorMonths ? `${parseFloat(loan.tenorMonths)} mo` : '—')
                : isFieldVisible('loans', 'maturityDate') && dtm != null
                  ? `${Math.max(0, dtm)}d`
                  : '—'
            return (
              <div className="relative overflow-hidden rounded-lg border px-2.5 py-2">
                <div className={cn(
                  'absolute left-0 right-0 top-0 h-0.5',
                  tone === 'red' ? 'bg-red-500' : tone === 'primary' ? 'bg-primary' : 'bg-emerald-500'
                )} />
                <p className="text-[10px] text-muted-foreground">{label}</p>
                <p className={cn('text-[12px] font-semibold', tone === 'red' && 'text-destructive')}>{value}</p>
              </div>
            )
          })()}
        </div>
      </div>

      {/* Next payment due */}
      {isFieldVisible('loans', 'principalAmount') && isActive && nextPayment && (() => {
        const expected = parseFloat(String(nextPayment.expectedAmount)) || 0
        const paid = parseFloat(String(nextPayment.actualAmountPaid ?? 0)) || 0
        const remaining = Math.max(expected - paid, 0)
        const isPartial = paid > 0 && paid < expected
        return (
          <div className="border-b px-5 py-4">
            <SidebarLabel>Next payment due</SidebarLabel>
            <div className="flex items-center gap-3 rounded-xl border p-3">
              <div className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                nextPayment.status === 'OVERDUE'
                  ? 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400'
                  : 'bg-primary/10 text-primary'
              )}>
                <CalendarClock className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-light tabular-nums leading-none">
                  {formatCurrency(remaining, currency)}
                </p>
                {isPartial && (
                  <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(paid, currency)} of {formatCurrency(expected, currency)} paid
                  </p>
                )}
                <p className={cn(
                  'mt-0.5 text-[11px]',
                  nextPayment.status === 'OVERDUE' ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground'
                )}>
                  {nextPayment.status === 'OVERDUE' ? 'Overdue' : 'Due'} {formatDate(nextPayment.dueDate)} · Period {nextPayment.periodNumber}
                </p>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Progress */}
      {isFieldVisible('loans', 'principalAmount') && scheduleStats && (
        <div className="border-b px-5 py-4">
          <SidebarLabel>Repayment progress</SidebarLabel>
          {/* Progress thresholds tuned to read as "neutral / on track / nearly there" rather
              than "stop / warning / good". 25% paid is normal mid-term; the previous amber tone
              read as a warning to users who were perfectly on schedule. */}
          {(() => {
            const pct = scheduleStats.progressPct
            const tone = pct >= 75 ? 'emerald' : pct >= 25 ? 'primary' : 'muted'
            return (
              <div className="flex items-center gap-3">
                <span className={cn(
                  'text-3xl font-light',
                  tone === 'emerald' ? 'text-emerald-600 dark:text-emerald-400' :
                  tone === 'primary' ? 'text-primary' : 'text-muted-foreground'
                )}>
                  {pct.toFixed(0)}%
                </span>
                <div className="flex-1">
                  <div className="mb-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        tone === 'emerald' ? 'bg-emerald-500' :
                        tone === 'primary' ? 'bg-primary' : 'bg-muted-foreground/40'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>{formatCurrency(scheduleStats.totalPaid, currency)} repaid</span>
                    <span>of {formatCurrency(scheduleStats.totalExpected, currency)}</span>
                  </div>
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {/* Key metrics — for ACTIVE/CLOSED loans only. DRAFT loans get the same projection
          numbers (and richer ones — affordability + cost verdict + exposure) in
          PreActivationReview. Showing both was 400-500px of duplicated projection UI before
          the user reached the schedule preview, so the sidebar steps back here and focuses
          on identity (loan details, lender, assignee). */}
      {!isDraft && (
        <div className="border-b px-4 py-4">
          <SidebarLabel className="px-1">Financials</SidebarLabel>
          <div className="grid grid-cols-2 gap-2">
            {isFieldVisible('loans', 'principalAmount') && <MetricCard label="Principal" value={formatCurrency(loan.principalAmount, currency)} accent="primary" />}
            {isFieldVisible('loans', 'interestRate') && (
              <MetricCard
                label="Interest rate"
                value={
                  <>
                    {fmtRate(loan.interestRate)}%
                    {loan.rateFrequency && (
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        {loan.rateFrequency === 'PM' ? 'per month' : 'per annum'}
                      </span>
                    )}
                  </>
                }
                accent="primary"
              />
            )}
            {isFieldVisible('loans', 'monthlyRepayment') && <MetricCard label="Monthly repayment" value={monthlyRepayment ? formatCurrency(monthlyRepayment, currency) : '—'} accent="emerald" />}
            {isFieldVisible('loans', 'totalInterest') && <MetricCard label="Total interest" value={totalInterest ? formatCurrency(totalInterest, currency) : '—'} accent="amber" />}
            {isFieldVisible('loans', 'maturityAmount') && <MetricCard label="Maturity amount" value={maturityAmount ? formatCurrency(maturityAmount, currency) : '—'} accent="violet" />}
            {isFieldVisible('loans', 'effectiveRate') && (
              <MetricCard
                label="EIR"
                value={effectiveRate ? `${fmtRate(effectiveRate)}%` : '—'}
                accent="primary"
                info="Effective Interest Rate — the true annual cost of the loan after compounding. Lets you compare loans on like-for-like terms regardless of how often interest is charged."
              />
            )}
          </div>
        </div>
      )}

      {/* Loan details */}
      <div className="border-b px-5 py-4">
        <SidebarLabel>Loan details</SidebarLabel>
        {isFieldVisible('loans', 'tenorMonths') && (
          <DetailRow
            label="Tenor"
            value={
              loan.tenorMonths
                ? `${parseFloat(loan.tenorMonths)} months${loan.tenorDays != null ? ` (${loan.tenorDays} days)` : ''}`
                : '—'
            }
            info="The full duration of the loan, from disbursement to maturity. A 12-month tenor means the loan is scheduled to be fully repaid 12 months after it was disbursed."
          />
        )}
        {interestModelLabel && (
          <DetailRow
            label="Interest type"
            value={interestModelLabel}
            info="How interest accrues on the balance. Simple interest applies only to the original principal. Compound interest applies to principal plus any accumulated interest, recalculated each compounding period."
          />
        )}
        {loan.paymentFrequency && (
          <DetailRow
            label="Repayment frequency"
            value={titleCase(loan.paymentFrequency)}
            info="How often a repayment falls due. Monthly means one payment per month; bullet means a single payment at maturity."
          />
        )}
        {fmtRepaymentType(loan) && (
          <DetailRow
            label="Repayment type"
            value={fmtRepaymentType(loan)!}
            info="How principal is repaid. Amortized: equal total payments. Equal principal: same principal each period with declining interest. Bullet: principal paid in full at maturity. Interest only: interest each period, principal at maturity."
          />
        )}
        {isFieldVisible('loans', 'repaymentPeriods') && (
          <DetailRow
            label={isDraft ? 'Projected payments' : 'Repayment periods'}
            value={String(loan.repaymentPeriods ?? '—')}
            info="The total number of scheduled repayments over the loan tenor. For a 12-month monthly loan this is 12; for a bullet loan it is 1."
          />
        )}
      </div>

      {/* Assigned to — terminology matches the Create Loan wizard's "Assigned to" field. The
          subtitle previously read "Loan Officer" which presumed a banking-side role taxonomy
          that doesn't fit borrower-side custom roles. */}
      {loan.assignedOfficerName && (
        <div className="border-b px-5 py-4">
          <SidebarLabel>Assigned to</SidebarLabel>
          <div className="rounded-xl border p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                {initials(loan.assignedOfficerName)}
              </div>
              <div>
                <p className="text-[13px] font-medium">{loan.assignedOfficerName}</p>
                <p className="text-[11.5px] text-muted-foreground">Responsible for this loan</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lender — gated on access to the `lenders` entity. The label respects per-field
          visibility: full name when first/surname are visible, lender code otherwise (matches
          the CreateLoan dropdown's rule). */}
      {canAccess('lenders') && (
        <LenderCard loan={loan} onOpen={() => navigate(`/lenders/${loan.lenderId}`)} />
      )}
    </>
  )
}

// Mobile-strip equivalent of LenderCard — same name/code fallback, rendered as a KeyFactCard.
// Same component-isolation reason: keeps field-visibility hooks out of the parent's hook list.
function MobileLenderFact({ loan }: { loan: Loan }) {
  const { primary } = useLenderDisplay(loan)
  return <KeyFactCard label="Lender" value={primary} />
}

// Renders the lender card with name/code fallback. Lives in its own component so the field-
// visibility hooks aren't called from the parent (keeps that component's hook list stable
// regardless of whether the user has lender access).
function LenderCard({ loan, onOpen }: { loan: Loan; onOpen: () => void }) {
  const { primary, secondary } = useLenderDisplay(loan)
  const initials = (loan.lenderCode || primary).slice(0, 2).toUpperCase()
  return (
    <div className="px-5 py-4">
      <SidebarLabel>Lender</SidebarLabel>
      <button
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-muted/50"
      >
        <div className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[13px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium">{primary}</p>
          <p className="truncate font-mono text-[11.5px] text-muted-foreground">
            {secondary ?? 'View lender profile'}
          </p>
        </div>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </button>
    </div>
  )
}
