import { useState } from 'react'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useBillingPlans, useBillingTransactions, useCreateCheckout } from '@/hooks/useBilling'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Section } from '../settings-components'
import { X, DollarSign } from 'lucide-react'
import type { SubscriptionPlanDetail } from '@/types/billing.types'

const PLAN_DISPLAY: Record<string, { name: string; meta: string; featured?: boolean; enterprise?: boolean }> = {
  STARTER: { name: 'Starter', meta: 'Free forever · Up to 1 loan' },
  PRO: { name: 'Pro', meta: 'per month · 3 active loans', featured: true },
  MAX: { name: 'Enterprise', meta: 'per month · Unlimited', enterprise: true },
}

export function BillingTab() {
  const { data: usage } = usePlanUsage()
  const { data: tenant } = useTenantInfo()
  const { data: plans, isLoading: plansLoading } = useBillingPlans()
  const { data: txData, isLoading: txLoading } = useBillingTransactions()
  const createCheckout = useCreateCheckout()
  const [currencyModal, setCurrencyModal] = useState<SubscriptionPlanDetail | null>(null)

  const currentTier = usage?.tier ?? tenant?.subscriptionTier ?? 'STARTER'
  const tierOrder = (t: string) => t === 'STARTER' ? 0 : t === 'PRO' ? 1 : t === 'MAX' ? 2 : -1

  const handleUpgrade = (plan: SubscriptionPlanDetail) => {
    setCurrencyModal(plan)
  }

  const handleCheckout = (currency: 'USD' | 'ZAR') => {
    if (!currencyModal) return
    createCheckout.mutate({ targetTier: currencyModal.tier, currency })
    setCurrencyModal(null)
  }

  if (plansLoading) {
    return <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div>
  }

  const transactions = txData ? ('data' in txData ? txData.data : []) : []

  return (
    <div className="space-y-8">
      {/* Pricing Cards */}
      <Section title="Choose Your Plan">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3" style={{ alignItems: 'stretch' }}>
          {(plans ?? []).map((plan) => {
            const isCurrent = plan.tier === currentTier
            const isUpgrade = tierOrder(plan.tier) > tierOrder(currentTier)
            const display = PLAN_DISPLAY[plan.tier] ?? { name: plan.tier, meta: '' }
            const isFeatured = display.featured
            const isEnterprise = display.enterprise

            return (
              <div
                key={plan.tier}
                className={cn(
                  'relative flex flex-col rounded-xl p-7 transition-all duration-200',
                  isFeatured
                    ? 'bg-[#0A1628] text-white shadow-[0_8px_40px_rgba(0,0,0,0.18)]'
                    : 'border border-border bg-card',
                  !isFeatured && 'hover:shadow-lg hover:-translate-y-1'
                )}
              >
                {/* Current plan badge */}
                {isCurrent && (
                  <span className={cn(
                    'absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-1 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap',
                    isFeatured
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-primary text-primary-foreground'
                  )}>
                    Current Plan
                  </span>
                )}

                {/* Most Popular badge (when not current) */}
                {isFeatured && !isCurrent && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary-foreground whitespace-nowrap">
                    Most Popular
                  </span>
                )}

                {/* Plan name */}
                <div className={cn(
                  'mb-5 text-xs font-semibold uppercase tracking-widest',
                  isFeatured ? 'text-gray-400' : 'text-muted-foreground'
                )}>
                  {display.name}
                </div>

                {/* Price row */}
                <div className="mb-1 flex items-baseline gap-2 flex-wrap">
                  {isEnterprise ? (
                    <span className="font-serif text-[44px] font-medium leading-none">Custom</span>
                  ) : plan.monthlyPrice === 0 ? (
                    <span className="font-serif text-[44px] font-medium leading-none">$0</span>
                  ) : (
                    <span className="font-serif text-[44px] font-medium leading-none">
                      <sup className="text-xl align-top">$</sup>{plan.monthlyPrice}
                    </span>
                  )}
                  <span className={cn(
                    'text-[13px]',
                    isFeatured ? 'text-gray-400' : 'text-muted-foreground'
                  )}>
                    {display.meta}
                  </span>
                </div>

                {/* Description */}
                <p className={cn(
                  'mt-4 mb-6 text-[13.5px] leading-relaxed font-light',
                  isFeatured ? 'text-gray-500' : 'text-muted-foreground'
                )}>
                  {plan.tier === 'STARTER' && 'Everything you need to get started managing your loan obligations.'}
                  {plan.tier === 'PRO' && 'For growing portfolios that need automation, team collaboration, and reporting.'}
                  {plan.tier === 'MAX' && 'For established operations that need unlimited scale, full auditability, and priority support.'}
                </p>

                {/* Features */}
                <ul className="mb-7 flex flex-1 flex-col gap-3">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 text-[13.5px]">
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
                        <path d="M2.5 7l3.5 3.5L11.5 3.5" stroke={isFeatured ? '#14919b' : '#1A4FBB'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      <span className={isFeatured ? '' : ''}>{f}</span>
                    </li>
                  ))}
                </ul>

                {/* Action button */}
                {isCurrent ? (
                  <button
                    disabled
                    className={cn(
                      'mt-auto w-full rounded-full py-3 text-sm font-medium',
                      isFeatured
                        ? 'border border-white/20 bg-white/10 text-white/60'
                        : 'border border-primary/30 bg-primary/10 text-primary'
                    )}
                  >
                    Current Plan
                  </button>
                ) : isUpgrade ? (
                  <button
                    onClick={() => handleUpgrade(plan)}
                    disabled={createCheckout.isPending}
                    className={cn(
                      'mt-auto w-full rounded-full py-3 text-sm font-medium transition-all disabled:opacity-50',
                      isFeatured
                        ? 'bg-primary text-primary-foreground shadow-[0_4px_16px_rgba(26,79,187,0.3)] hover:opacity-90'
                        : isEnterprise
                          ? 'border-[1.5px] border-primary bg-transparent text-primary hover:bg-primary/5'
                          : 'bg-primary text-primary-foreground hover:bg-primary/90'
                    )}
                  >
                    {createCheckout.isPending ? 'Processing...' : isEnterprise ? 'Talk to Sales' : 'Upgrade'}
                  </button>
                ) : (
                  <button
                    disabled
                    className="mt-auto w-full rounded-full border border-border py-3 text-sm font-medium text-muted-foreground"
                    title="Downgrades are not supported"
                  >
                    Downgrade
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </Section>

      {/* Payment History */}
      <Section title="Payment History">
        {txLoading ? (
          <div className="flex justify-center py-6"><LoadingSpinner /></div>
        ) : transactions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-input p-6 text-center">
            <p className="text-sm text-muted-foreground">No payment history yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-2 pr-4 font-medium">Date</th>
                  <th className="pb-2 pr-4 font-medium">Plan</th>
                  <th className="pb-2 pr-4 font-medium">Amount</th>
                  <th className="pb-2 pr-4 font-medium">Currency</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} className="border-b last:border-0">
                    <td className="py-3 pr-4">{new Date(tx.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 pr-4 font-medium">{tx.targetTier}</td>
                    <td className="py-3 pr-4">{tx.currency === 'ZAR' ? 'R' : '$'}{Number(tx.amount).toLocaleString()}</td>
                    <td className="py-3 pr-4">{tx.currency}</td>
                    <td className="py-3">
                      <span className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
                        tx.status === 'COMPLETED' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
                        tx.status === 'PENDING' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
                        tx.status === 'FAILED' && 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
                      )}>
                        {tx.status.charAt(0) + tx.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Currency Picker Modal */}
      {currencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setCurrencyModal(null)}>
          <div className="w-full max-w-sm rounded-lg border bg-card shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b p-4">
              <h3 className="text-base font-semibold">Choose Currency</h3>
              <button onClick={() => setCurrencyModal(null)} className="rounded-md p-1 text-muted-foreground hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <p className="text-sm text-muted-foreground">
                Select your payment currency for the <span className="font-medium text-foreground">{PLAN_DISPLAY[currencyModal.tier]?.name ?? currencyModal.tier}</span> plan.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleCheckout('USD')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 transition-colors hover:border-primary hover:bg-primary/5"
                >
                  <DollarSign className="h-6 w-6 text-emerald-600" />
                  <span className="text-lg font-bold">${currencyModal.monthlyPrice}</span>
                  <span className="text-xs text-muted-foreground">USD</span>
                </button>
                <button
                  onClick={() => handleCheckout('ZAR')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 transition-colors hover:border-primary hover:bg-primary/5"
                >
                  <span className="text-lg font-bold text-emerald-600">R</span>
                  <span className="text-lg font-bold">R{currencyModal.monthlyPriceZar.toLocaleString()}</span>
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
