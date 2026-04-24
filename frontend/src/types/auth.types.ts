export type Role = 'OWNER' | 'STAFF' | 'LENDER'

export type UserStatus = 'Active' | 'Pending' | 'Suspended'

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: Role
  phone?: string
  isActive: boolean
  is2faEnabled: boolean
  tenantId: string
  lastLoginAt?: string
  staffGroupId?: string
  status: UserStatus
  statusReason?: string
  incomeCurrency?: string
  monthlyIncome?: string
  monthlyExpenses?: string
  safeInstallmentRatio?: string
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string  // Will be empty string (actual token is in httpOnly cookie)
  expiresIn: number
  user: User
  tenant: TenantInfo
  onboardingCompleted?: boolean
}

export interface TenantInfo {
  id: string
  name: string
  slug: string
  subscriptionTier: SubscriptionTier
  onboardingCompleted: boolean
  ownerUserId?: string
  status?: string
}

export type SubscriptionTier = 'STARTER' | 'PRO' | 'MAX'

export interface AuthState {
  accessToken: string | null
  user: User | null
  tenant: TenantInfo | null
  isAuthenticated: boolean
  isBootstrapping: boolean
}
