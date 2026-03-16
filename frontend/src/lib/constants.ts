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
  { label: 'Tasks', path: '/tasks', icon: 'CheckSquare', roles: ['OWNER', 'STAFF'] },
  { label: 'Reports', path: '/reports', icon: 'BarChart3', roles: ['OWNER', 'STAFF'], group: 'Insights' },
  { label: 'Audit Log', path: '/audit-logs', icon: 'ScrollText', roles: ['OWNER'], group: 'Insights' },
  { label: 'Loan Preview', path: '/loan-preview', icon: 'Calculator', roles: ['OWNER'], group: 'Insights' },
]

export const EXCHANGE_CURRENCIES = ['USD', 'ZAR', 'GBP', 'EUR', 'ZWG'] as const

/* ─── Investor / Payment constants ─── */

export const INVESTOR_CURRENCIES = [
  { value: 'KES', label: 'KES - Kenyan Shilling' },
  { value: 'UGX', label: 'UGX - Ugandan Shilling' },
  { value: 'TZS', label: 'TZS - Tanzanian Shilling' },
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'EUR', label: 'EUR - Euro' },
  { value: 'GBP', label: 'GBP - British Pound' },
]

export const NOTIFICATION_CHANNELS = [
  { value: 'EMAIL', label: 'Email' },
  { value: 'SMS', label: 'SMS' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
]

export const PAYMENT_METHODS = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  { value: 'CASH', label: 'Cash' },
  { value: 'OTHER', label: 'Other' },
]

export const MOBILE_PROVIDERS = [
  { value: 'ECOCASH', label: 'EcoCash' },
  { value: 'M-PESA', label: 'M-Pesa' },
  { value: 'AIRTEL_MONEY', label: 'Airtel Money' },
  { value: 'T-KASH', label: 'T-Kash' },
  { value: 'MTN_MONEY', label: 'MTN Money' },
]

export const PAYMENT_METHOD_ICONS = {
  BANK_TRANSFER: 'Building2',
  MOBILE_MONEY: 'Smartphone',
  CASH: 'Banknote',
  OTHER: 'Wallet',
} as const
