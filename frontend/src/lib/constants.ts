import type { Role } from '@/types/auth.types'

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Owner',
  ADMIN: 'Administrator',
  LOAN_OFFICER: 'Loan Officer',
  FINANCE: 'Finance',
  INVESTOR: 'Investor',
}

export const ROLE_HIERARCHY: Role[] = [
  'OWNER',
  'ADMIN',
  'LOAN_OFFICER',
  'FINANCE',
  'INVESTOR',
]

export const NAV_ITEMS: Array<{
  label: string
  path: string
  icon: string
  roles: Role[]
}> = [
  { label: 'Dashboard', path: '/dashboard', icon: 'LayoutDashboard', roles: ['OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE', 'INVESTOR'] },
  { label: 'Investors', path: '/investors', icon: 'Users', roles: ['OWNER', 'ADMIN', 'LOAN_OFFICER'] },
  { label: 'Loans', path: '/loans', icon: 'Landmark', roles: ['OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE'] },
  { label: 'Payments', path: '/payments', icon: 'CreditCard', roles: ['OWNER', 'ADMIN', 'FINANCE'] },
  { label: 'Tasks', path: '/tasks', icon: 'CheckSquare', roles: ['OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE'] },
  { label: 'Staff Groups', path: '/staff-groups', icon: 'UsersRound', roles: ['OWNER', 'ADMIN'] },
  { label: 'Reports', path: '/reports', icon: 'BarChart3', roles: ['OWNER', 'ADMIN', 'FINANCE'] },
  { label: 'Audit Log', path: '/audit-logs', icon: 'ScrollText', roles: ['OWNER', 'ADMIN'] },
]

export const CURRENCIES = ['USD', 'ZAR', 'GBP', 'EUR', 'ZWG'] as const
