import { useState } from 'react'
import { usePlanUsage, useTenantInfo } from '@/hooks/useTenant'
import { useBillingPlans, useBillingTransactions, useCreateCheckout } from '@/hooks/useBilling'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Section } from '../settings-components'
import {
  X, DollarSign, Check, CreditCard, Crown, Zap,
} from 'lucide-react'
import type { SubscriptionPlanDetail } from '@/types/billing.types'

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
        <div className="grid gap-4 md:grid-cols-3">
          {(plans ?? []).map((plan) => {
            const isCurrent = plan.tier === currentTier
            const isUpgrade = tierOrder(plan.tier) > tierOrder(currentTier)

            return (
              <div
                key={plan.tier}
                className={cn(
                  'relative rounded-lg border p-5 transition-shadow',
                  isCurrent
                    ? 'border-primary bg-primary/5 shadow-md'
                    : 'border-border hover:shadow-sm'
                )}
              >
                {isCurrent && (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                    Current Plan
                  </span>
                )}

                <div className="mb-4">
                  <div className="flex items-center gap-2">
                    {plan.tier === 'MAX' ? (
                      <Crown className="h-5 w-5 text-amber-500" />
                    ) : plan.tier === 'PRO' ? (
                      <Zap className="h-5 w-5 text-blue-500" />
                    ) : (
                      <CreditCard className="h-5 w-5 text-muted-foreground" />
                    )}
                    <h3 className="text-lg font-bold">{plan.tier}</h3>
                  </div>
                  <div className="mt-2">
                    {plan.monthlyPrice === 0 ? (
                      <p className="text-2xl font-bold">Free</p>
                    ) : (
                      <>
                        <p className="text-2xl font-bold">${plan.monthlyPrice}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
                        <p className="text-sm text-muted-foreground">R{plan.monthlyPriceZar.toLocaleString()}/mo</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="mb-4 space-y-1.5 text-sm text-muted-foreground">
                  <p>{plan.maxInvestors >= 999999 ? 'Unlimited' : plan.maxInvestors} investor{plan.maxInvestors !== 1 ? 's' : ''}</p>
                  <p>{plan.maxLoans >= 999999 ? 'Unlimited' : plan.maxLoans} loan{plan.maxLoans !== 1 ? 's' : ''}</p>
                  <p>{plan.maxUsers >= 999999 ? 'Unlimited' : plan.maxUsers} staff</p>
                </div>

                <ul className="mb-5 space-y-1.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <button
                    disabled
                    className="w-full rounded-md border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary"
                  >
                    Current Plan
                  </button>
                ) : isUpgrade ? (
                  <button
                    onClick={() => handleUpgrade(plan)}
                    disabled={createCheckout.isPending}
                    className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {createCheckout.isPending ? 'Processing...' : 'Upgrade'}
                  </button>
                ) : (
                  <button
                    disabled
                    className="w-full rounded-md border border-input px-4 py-2 text-sm font-medium text-muted-foreground"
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
          <div className="w-full max-w-sm rounded-lg bg-card border shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b p-4">
              <h3 className="text-base font-semibold">Choose Currency</h3>
              <button onClick={() => setCurrencyModal(null)} className="rounded-md p-1 text-muted-foreground hover:bg-accent">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-muted-foreground">
                Select your payment currency for the <span className="font-medium text-foreground">{currencyModal.tier}</span> plan.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleCheckout('USD')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 hover:border-primary hover:bg-primary/5 transition-colors"
                >
                  <DollarSign className="h-6 w-6 text-emerald-600" />
                  <span className="text-lg font-bold">${currencyModal.monthlyPrice}</span>
                  <span className="text-xs text-muted-foreground">USD</span>
                </button>
                <button
                  onClick={() => handleCheckout('ZAR')}
                  className="flex flex-col items-center gap-1 rounded-lg border border-input p-4 hover:border-primary hover:bg-primary/5 transition-colors"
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
