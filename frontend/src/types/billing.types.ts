import type { SubscriptionTier } from './auth.types'

export interface SubscriptionPlanDetail {
  id: string
  tier: SubscriptionTier
  maxInvestors: number
  maxLoans: number
  maxUsers: number
  features: string[]
  monthlyPrice: number
  monthlyPriceZar: number
}

export interface CheckoutResponse {
  checkoutId: string
  redirectUrl: string
}

export interface BillingTransaction {
  id: string
  targetTier: SubscriptionTier
  amount: number
  currency: string
  status: 'PENDING' | 'COMPLETED' | 'FAILED'
  createdAt: string
}
