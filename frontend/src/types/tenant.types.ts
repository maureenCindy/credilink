import type { SubscriptionTier } from './auth.types'

export type TenantStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED'

export interface Tenant {
  id: string
  name: string
  slug: string
  subscriptionTier: SubscriptionTier
  status: TenantStatus
  createdAt: string
}

export interface SubscriptionPlan {
  id: string
  tier: SubscriptionTier
  maxInvestors: number
  maxLoans: number
  maxUsers: number
  features: string[]
  monthlyPrice: number
}

export interface PlanUsage {
  currentInvestors: number
  maxInvestors: number
  currentLoans: number
  maxLoans: number
  currentUsers: number
  maxUsers: number
  tier: SubscriptionTier
}
