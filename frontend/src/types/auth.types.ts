export type Role = 'OWNER' | 'ADMIN' | 'LOAN_OFFICER' | 'FINANCE' | 'INVESTOR'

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
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: User
  tenant: TenantInfo
}

export interface TenantInfo {
  id: string
  name: string
  slug: string
  subscriptionTier: SubscriptionTier
}

export type SubscriptionTier = 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE'

export interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  user: User | null
  tenant: TenantInfo | null
  isAuthenticated: boolean
}
