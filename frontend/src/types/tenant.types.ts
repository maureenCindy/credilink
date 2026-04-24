import type { SubscriptionTier } from './auth.types'

export type TenantStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED'

export type AgreementMode = 'NONE' | 'TEMPLATE' | 'UPLOAD'

export interface Tenant {
  id: string
  name: string
  slug: string
  ownerUserId?: string
  country?: string
  timezone?: string
  currency?: string
  notificationChannel?: string
  dateFormat?: string
  numberFormat?: string
  agreementMode?: AgreementMode
  allowExternalUpload?: boolean
  agreementTemplateFileName?: string
  agreementTemplateUploadedAt?: string
  onboardingCompleted: boolean
  fiscalYearStartMonth?: number
  tagline?: string
  brandColor?: string
  logoUrl?: string
  subscriptionTier: SubscriptionTier
  status: TenantStatus
  createdAt: string
  // Account-level defaults
  taskReminderDaysBefore?: number
  defaultVerdictGreenMaxRate?: string
  defaultVerdictGreenMaxTenor?: number
  defaultVerdictAmberMaxRate?: string
  defaultVerdictAmberMaxTenor?: number
  defaultQuietHoursStart?: string
  defaultQuietHoursEnd?: string
  defaultMaxRemindersPerLoan?: number
}

export interface SubscriptionPlan {
  id: string
  tier: SubscriptionTier
  maxLenders: number
  maxLoans: number
  maxUsers: number
  features: string[]
  monthlyPrice: number
}

export interface PlanUsage {
  currentPortfolios: number
  maxPortfolios: number
  currentLenders: number
  maxLenders: number
  currentLoans: number
  maxLoans: number
  activeLoans: number
  currentUsers: number
  maxUsers: number
  tier: SubscriptionTier
}
