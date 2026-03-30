import type { SubscriptionTier } from './auth.types'

export interface SubscriptionPlanDetail {
  id: string
  tier: SubscriptionTier
  maxLenders: number
  maxLoans: number
  maxUsers: number
  maxPortfolios: number
  maxTaskRules: number
  maxReminderRules: number
  maxStorageMb: number
  auditRetentionDays: number
  exportFormats: string[]
  features: string[]
  monthlyPrice: number
  monthlyPriceZar?: number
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
