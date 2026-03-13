import type { Role } from '@/types/auth.types'

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Owner',
  STAFF: 'Staff',
  INVESTOR: 'Investor',
}

export const ROLE_HIERARCHY: Role[] = [
  'OWNER',
  'STAFF',
  'INVESTOR',
]

export const NAV_ITEMS: Array<{
  label: string
  path: string
  icon: string
  roles: Role[]
  group?: string
}> = [
  { label: 'Dashboard', path: '/dashboard', icon: 'LayoutDashboard', roles: ['OWNER', 'STAFF', 'INVESTOR'] },
  { label: 'Investors', path: '/investors', icon: 'Users', roles: ['OWNER', 'STAFF'] },
  { label: 'Loans', path: '/loans', icon: 'Landmark', roles: ['OWNER', 'STAFF'] },
  { label: 'Payments', path: '/payments', icon: 'CreditCard', roles: ['OWNER', 'STAFF'] },
  { label: 'Tasks', path: '/tasks', icon: 'CheckSquare', roles: ['OWNER', 'STAFF'] },
  { label: 'Reports', path: '/reports', icon: 'BarChart3', roles: ['OWNER', 'STAFF'], group: 'Insights' },
  { label: 'Audit Log', path: '/audit-logs', icon: 'ScrollText', roles: ['OWNER'], group: 'Insights' },
  { label: 'Loan Preview', path: '/loan-preview', icon: 'Calculator', roles: ['OWNER'], group: 'Insights' },
]

export const CURRENCIES = ['USD', 'ZAR', 'GBP', 'EUR', 'ZWG'] as const
