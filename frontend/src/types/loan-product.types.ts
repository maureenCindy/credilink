export type InterestMethod = 'SIMPLE' | 'COMPOUND'
export type CompoundingFrequency = 'MONTHLY' | 'QUARTERLY' | 'YEARLY'
export type PaymentFrequency = 'WEEKLY' | 'BI_WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'SEMI_ANNUALLY' | 'ANNUALLY' | 'BULLET'
export type PrincipalPaymentType = 'AMORTIZED' | 'EQUAL_PRINCIPAL' | 'BULLET' | 'INTEREST_ONLY'
export type InterestPaymentTiming = 'PERIODIC' | 'UPFRONT' | 'CAPITALIZED'
export type GracePeriodType = 'NONE' | 'PRINCIPAL_ONLY' | 'FULL'

export interface LoanProduct {
  id: string
  name: string
  description?: string
  // Interest config
  interestMethod: InterestMethod
  compoundingFrequency?: CompoundingFrequency
  rateType: string
  rateFrequency: string
  // Repayment config
  allowedPaymentFrequencies: PaymentFrequency[]
  defaultPaymentFrequency: PaymentFrequency
  principalPaymentType: PrincipalPaymentType
  interestPaymentTiming: InterestPaymentTiming
  gracePeriodType: GracePeriodType
  gracePeriodDuration: number
  // Defaults & bounds
  defaultRate?: string
  defaultTenor?: number
  minPrincipal?: string
  maxPrincipal?: string
  minRate?: string
  maxRate?: string
  minTenor?: number
  maxTenor?: number
  currency?: string
  isActive: boolean
}

export interface CreateLoanProductRequest {
  name: string
  description?: string
  interestMethod: InterestMethod
  compoundingFrequency?: CompoundingFrequency
  rateFrequency?: string
  allowedPaymentFrequencies: PaymentFrequency[]
  defaultPaymentFrequency: PaymentFrequency
  principalPaymentType: PrincipalPaymentType
  interestPaymentTiming?: InterestPaymentTiming
  gracePeriodType?: GracePeriodType
  gracePeriodDuration?: number
  defaultRate?: number
  defaultTenor?: number
  minPrincipal?: number
  maxPrincipal?: number
  minRate?: number
  maxRate?: number
  minTenor?: number
  maxTenor?: number
  currency?: string
}

export interface UpdateLoanProductRequest {
  name?: string
  description?: string
  interestMethod?: InterestMethod
  compoundingFrequency?: CompoundingFrequency
  rateFrequency?: string
  allowedPaymentFrequencies?: PaymentFrequency[]
  defaultPaymentFrequency?: PaymentFrequency
  principalPaymentType?: PrincipalPaymentType
  interestPaymentTiming?: InterestPaymentTiming
  gracePeriodType?: GracePeriodType
  gracePeriodDuration?: number
  defaultRate?: number
  defaultTenor?: number
  minPrincipal?: number
  maxPrincipal?: number
  minRate?: number
  maxRate?: number
  minTenor?: number
  maxTenor?: number
  currency?: string
}
