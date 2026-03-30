import { useState } from 'react'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useBillingPlans, useBillingTransactions, useCreateCheckout } from '@/hooks/useBilling'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import {
  Check, Zap, ChevronDown, ChevronLeft, ChevronRight,
  ArrowLeft, Eye, Download, Receipt, X, DollarSign,
} from 'lucide-react'
import type { SubscriptionPlanDetail } from '@/types/billing.types'

const PLAN_NAMES: Record<string, string> = {
  STARTER: 'Starter',
  PRO: 'Pro',
  MAX: 'Max',
}

const PLAN_TAGLINES: Record<string, string> = {
  STARTER: 'Free forever — get started managing your loans',
  PRO: 'For growing portfolios that need automation & reporting',
  MAX: 'Unlimited scale with full auditability & integrations',
}

/* ═══════════════════════════════════════════════════════
   Main Billing Tab
   ═══════════════════════════════════════════════════════ */

export function BillingTab() {
  const [showAdjust, setShowAdjust] = useState(false)

  if (showAdjust) {
    return <AdjustPlanPage onBack={() => setShowAdjust(false)} />
  }

  return (
    <div className="space-y-6">
      <CurrentPlanCard onAdjust={() => setShowAdjust(true)} />
      <InvoicesSection />
    </div>
  )
}

/* ─── Current Plan Card ─── */

function CurrentPlanCard({ onAdjust }: { onAdjust: () => void }) {
  const { data: usage } = usePlanUsage()
  const { data: tenant } = useTenantInfo()
  const { data: plans } = useBillingPlans()

  const currentTier = usage?.tier ?? tenant?.subscriptionTier ?? 'STARTER'
  const currentPlan = (plans ?? []).find((p) => p.tier === currentTier)
  const tierLabel = PLAN_NAMES[currentTier] ?? currentTier

  return (
    <div className="rounded-xl border bg-card">
      <div className="flex items-center justify-between px-6 py-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Current Plan</p>
          <div className="mt-1 flex items-baseline gap-2">
            <h2 className="text-2xl font-bold">{tierLabel}</h2>
            {currentPlan && (
              <span className="text-sm text-muted-foreground">
                {currentPlan.monthlyPrice === 0 ? '— Free' : `— $${currentPlan.monthlyPrice}/mo`}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {PLAN_TAGLINES[currentTier]}
          </p>
        </div>
        <button
          onClick={onAdjust}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-primary bg-primary/5 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
        >
          <Zap className="h-3.5 w-3.5" />
          Adjust Plan
        </button>
      </div>

      {/* Quick limits summary */}
      {currentPlan && (
        <div className="border-t px-6 py-4">
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            <QuickStat label="Lenders" value={formatLimit(currentPlan.maxLenders)} />
            <QuickStat label="Loans" value={formatLimit(currentPlan.maxLoans)} />
            <QuickStat label="Members" value={formatLimit(currentPlan.maxUsers)} />
            <QuickStat label="Portfolios" value={formatLimit(currentPlan.maxPortfolios)} />
            <QuickStat label="Storage" value={formatStorage(currentPlan.maxStorageMb)} />
            <QuickStat label="Exports" value={(currentPlan.exportFormats ?? ['CSV']).join(', ')} />
          </div>
        </div>
      )}
    </div>
  )
}

function QuickStat({ label, value }: { label: string; value: string }) {
  const isUnlimited = value === 'Unlimited'
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground">{label}:</span>
      <span className={cn('text-xs font-semibold', isUnlimited && 'text-emerald-600 dark:text-emerald-400')}>
        {value}
      </span>
    </div>
  )
}

/* ─── Invoices Section ─── */

function InvoicesSection() {
  const [page, setPage] = useState(0)
  const { data: txData, isLoading } = useBillingTransactions(page)

  const transactions = txData ? ('data' in txData ? txData.data : []) : []
  const totalPages = (txData as any)?.totalPages ?? 1
  const totalElements = (txData as any)?.totalElements ?? 0

  return (
    <div className="rounded-xl border bg-card">
      <div className="border-b px-6 py-4">
        <h2 className="text-base font-semibold">Invoices</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Your billing history and payment receipts.
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8"><LoadingSpinner /></div>
      ) : transactions.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <Receipt className="mx-auto h-8 w-8 text-muted-foreground/40" />
          <p className="mt-2 text-sm text-muted-foreground">No invoices yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Invoices will appear here when you upgrade or renew your plan.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Date</th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Plan</th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground text-right">Amount</th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground text-center">Status</th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      {new Date(tx.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="px-6 py-3.5 font-medium">
                      {PLAN_NAMES[tx.targetTier] ?? tx.targetTier}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap font-medium">
                      {tx.currency === 'ZAR' ? 'R' : '$'}{Number(tx.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      <span className="ml-1 text-xs text-muted-foreground">{tx.currency}</span>
                    </td>
                    <td className="px-6 py-3.5 text-center">
                      <span className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium',
                        tx.status === 'COMPLETED' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
                        tx.status === 'PENDING' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
                        tx.status === 'FAILED' && 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
                      )}>
                        {tx.status.charAt(0) + tx.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          title="View invoice"
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          title="Download invoice"
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        {tx.status === 'COMPLETED' && (
                          <button
                            title="Download receipt"
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t px-6 py-3">
              <p className="text-xs text-muted-foreground">
                Page {page + 1} of {totalPages} ({totalElements} total)
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Adjust Plan Page (full-tab overlay)
   ═══════════════════════════════════════════════════════ */

function AdjustPlanPage({ onBack }: { onBack: () => void }) {
  const { data: usage } = usePlanUsage()
  const { data: tenant } = useTenantInfo()
  const { data: plans, isLoading } = useBillingPlans()
  const createCheckout = useCreateCheckout()
  const [currencyModal, setCurrencyModal] = useState<SubscriptionPlanDetail | null>(null)

  const currentTier = usage?.tier ?? tenant?.subscriptionTier ?? 'STARTER'
  const tierOrder = (t: string) => t === 'STARTER' ? 0 : t === 'PRO' ? 1 : t === 'MAX' ? 2 : -1
  const sortedPlans = (plans ?? []).sort((a, b) => a.monthlyPrice - b.monthlyPrice)

  const handleCheckout = (currency: 'USD' | 'ZAR') => {
    if (!currencyModal) return
    createCheckout.mutate({ targetTier: currencyModal.tier, currency })
    setCurrencyModal(null)
  }

  if (isLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  return (
    <div className="space-y-6">
      {/* Back header */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h2 className="text-lg font-bold">Adjust Plan</h2>
          <p className="text-xs text-muted-foreground">Compare plans and choose what fits your needs.</p>
        </div>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {sortedPlans.map((plan) => {
          const isCurrent = plan.tier === currentTier
          const isUpgrade = tierOrder(plan.tier) > tierOrder(currentTier)

          return (
            <div
              key={plan.tier}
              className={cn(
                'relative flex flex-col rounded-xl border p-6 transition-all',
                isCurrent
                  ? 'border-primary bg-primary/5 shadow-sm'
                  : 'border-border bg-card hover:shadow-sm'
              )}
            >
              {isCurrent && (
                <span className="absolute -top-2.5 left-4 rounded-full bg-primary px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground">
                  Current Plan
                </span>
              )}

              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {PLAN_NAMES[plan.tier] ?? plan.tier}
              </p>
              <p className="mt-2 text-3xl font-bold">
                {plan.monthlyPrice === 0 ? 'Free' : (
                  <>
                    <span className="text-lg align-top">$</span>{plan.monthlyPrice}
                    <span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </>
                )}
              </p>
              <p className="mt-1 mb-5 text-xs text-muted-foreground">
                {PLAN_TAGLINES[plan.tier]}
              </p>

              {/* What's included preview */}
              <ul className="mb-6 flex-1 space-y-2">
                {getFeatureHighlights(plan.tier).slice(0, 5).map((h) => (
                  <li key={h} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>{h}</span>
                  </li>
                ))}
                {getFeatureHighlights(plan.tier).length > 5 && (
                  <li className="text-xs text-muted-foreground/60 pl-5">
                    + {getFeatureHighlights(plan.tier).length - 5} more
                  </li>
                )}
              </ul>

              {/* Action */}
              {isCurrent ? (
                <button disabled className="mt-auto w-full rounded-lg border border-primary/30 bg-primary/10 py-2.5 text-sm font-medium text-primary">
                  Current Plan
                </button>
              ) : isUpgrade ? (
                <button
                  onClick={() => setCurrencyModal(plan)}
                  disabled={createCheckout.isPending}
                  className="mt-auto w-full rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  Upgrade to {PLAN_NAMES[plan.tier]}
                </button>
              ) : (
                <button
                  disabled
                  className="mt-auto w-full rounded-lg border border-border py-2.5 text-sm font-medium text-muted-foreground"
                  title="Contact support to downgrade"
                >
                  Downgrade
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* Limits comparison table */}
      <div className="rounded-xl border bg-card">
        <div className="border-b px-6 py-4">
          <h2 className="text-base font-semibold">Plan Limits Comparison</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Resource</th>
                {sortedPlans.map((plan) => (
                  <th key={plan.tier} className={cn('px-6 py-3 text-center text-xs font-medium uppercase tracking-wider', plan.tier === currentTier ? 'text-primary' : 'text-muted-foreground')}>
                    <div className="flex items-center justify-center gap-1">
                      {PLAN_NAMES[plan.tier]}
                      {plan.tier === currentTier && <Zap className="h-3 w-3" />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LIMIT_ROWS.map((row, i) => (
                <tr key={row.key} className={cn('border-b last:border-0', i % 2 === 0 && 'bg-muted/10')}>
                  <td className="px-6 py-3 text-muted-foreground">{row.label}</td>
                  {sortedPlans.map((plan) => {
                    const value = row.format?.(plan) ?? '—'
                    return (
                      <td key={plan.tier} className={cn('px-6 py-3 text-center', plan.tier === currentTier && 'font-medium', value === 'Unlimited' && 'text-emerald-600 dark:text-emerald-400')}>
                        {value}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Feature details accordion */}
      <div className="rounded-xl border bg-card">
        <div className="border-b px-6 py-4">
          <h2 className="text-base font-semibold">What's Included</h2>
        </div>
        <div className="divide-y">
          {sortedPlans.map((plan) => (
            <PlanFeatureAccordion
              key={plan.tier}
              tier={plan.tier}
              isCurrent={plan.tier === currentTier}
              highlights={getFeatureHighlights(plan.tier)}
            />
          ))}
        </div>
      </div>

      {/* Currency picker modal */}
      {currencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setCurrencyModal(null)}>
          <div className="w-full max-w-sm rounded-xl border bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h3 className="text-base font-semibold">Choose Currency</h3>
              <button onClick={() => setCurrencyModal(null)} className="rounded-md p-1 text-muted-foreground hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-sm text-muted-foreground">
                Select your payment currency for <span className="font-medium text-foreground">{PLAN_NAMES[currencyModal.tier]}</span>.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleCheckout('USD')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 transition-colors hover:border-primary hover:bg-primary/5"
                >
                  <DollarSign className="h-5 w-5 text-emerald-600" />
                  <span className="text-lg font-bold">${currencyModal.monthlyPrice}</span>
                  <span className="text-xs text-muted-foreground">USD</span>
                </button>
                <button
                  onClick={() => handleCheckout('ZAR')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 transition-colors hover:border-primary hover:bg-primary/5"
                >
                  <span className="text-sm font-bold text-emerald-600">R</span>
                  <span className="text-lg font-bold">R{(currencyModal.monthlyPriceZar ?? 0).toLocaleString()}</span>
                  <span className="text-xs text-muted-foreground">ZAR</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Shared
   ═══════════════════════════════════════════════════════ */

function formatLimit(value: number | undefined | null): string {
  if (value == null) return '—'
  if (value === -1) return 'Unlimited'
  return value.toLocaleString()
}

function formatStorage(mb: number): string {
  if (mb === -1) return 'Unlimited'
  if (mb >= 1024) return `${(mb / 1024).toFixed(0)} GB`
  return `${mb} MB`
}

function formatRetention(days: number): string {
  if (days === -1) return 'Unlimited'
  if (days >= 365) return `${Math.floor(days / 365)} year${days >= 730 ? 's' : ''}`
  return `${days} days`
}

interface LimitRow {
  label: string
  key: string
  format: (plan: SubscriptionPlanDetail) => string
}

const LIMIT_ROWS: LimitRow[] = [
  { label: 'Lenders', key: 'maxLenders', format: (p) => formatLimit(p.maxLenders) },
  { label: 'Loans', key: 'maxLoans', format: (p) => formatLimit(p.maxLoans) },
  { label: 'Team Members', key: 'maxUsers', format: (p) => formatLimit(p.maxUsers) },
  { label: 'Portfolios', key: 'maxPortfolios', format: (p) => formatLimit(p.maxPortfolios) },
  { label: 'Task Rules', key: 'maxTaskRules', format: (p) => formatLimit(p.maxTaskRules) },
  { label: 'Reminder Rules', key: 'maxReminderRules', format: (p) => formatLimit(p.maxReminderRules) },
  { label: 'File Storage', key: 'maxStorageMb', format: (p) => formatStorage(p.maxStorageMb) },
  { label: 'Audit Retention', key: 'auditRetentionDays', format: (p) => formatRetention(p.auditRetentionDays) },
  { label: 'Export Formats', key: 'exportFormats', format: (p) => (p.exportFormats ?? ['CSV']).join(', ') },
]

function PlanFeatureAccordion({ tier, isCurrent, highlights }: { tier: string; isCurrent: boolean; highlights: string[] }) {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-accent/50"
      >
        <div className="flex items-center gap-2">
          <p className={cn('text-sm font-semibold', isCurrent && 'text-primary')}>
            {PLAN_NAMES[tier] ?? tier}
          </p>
          {isCurrent && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">Current</span>
          )}
          <span className="text-xs text-muted-foreground">{highlights.length} features</span>
        </div>
        <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t bg-muted/20 px-6 py-4">
          <ul className="grid gap-2 sm:grid-cols-2">
            {highlights.map((h) => (
              <li key={h} className="flex items-start gap-2 text-xs text-muted-foreground">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function getFeatureHighlights(tier: string): string[] {
  switch (tier) {
    case 'STARTER':
      return [
        'Loan & lender management',
        'Repayment tracking & schedules',
        'Dashboard & analytics overview',
        'Task management',
        'Loan calculator',
        'In-app notifications',
        'CSV export',
        'KYC & loan document uploads',
        'Google sign-in & 2FA',
        'Portfolio sharing (view only)',
      ]
    case 'PRO':
      return [
        'Everything in Starter, plus:',
        'Payment approval workflow',
        'Custom role permissions',
        'Event alerts & recurring tasks',
        'All reports & date presets',
        'XLSX export',
        'Repayment & portfolio analytics',
        'Document templates & auto-agreements',
        'Risk thresholds configuration',
        'Custom email domain & SMS notifications',
        'Audit log export',
      ]
    case 'MAX':
      return [
        'Everything in Pro, plus:',
        'Unlimited lenders, loans & members',
        'Unlimited portfolios',
        'Custom roles (create your own)',
        'PDF export & lender statements',
        'Financial analytics',
        'WhatsApp notifications',
        'Custom email templates',
        'Field-level access control',
        'API access & webhooks',
        'White-label branding',
      ]
    default:
      return []
  }
}
