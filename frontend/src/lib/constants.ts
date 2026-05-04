import type { Role } from '@/types/auth.types'
import type { PermissionEntity } from '@/types/permissions.types'

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Owner',
  STAFF: 'Staff',
  LENDER: 'Lender',
}

export const ROLE_HIERARCHY: Role[] = [
  'OWNER',
  'STAFF',
  'LENDER',
]

export interface NavItem {
  label: string
  path: string
  icon: string
  group?: string
  /** IAM resource — item hidden if user can't access this resource */
  entity?: PermissionEntity
  /** Subscription feature key — item hidden if plan doesn't include this */
  feature?: string
}

export const NAV_ITEMS: NavItem[] = [
  // Main — visible to all authenticated users with resource access
  { label: 'Dashboard', path: '/dashboard', icon: 'LayoutDashboard' },
  { label: 'Loans', path: '/loans', icon: 'Landmark', entity: 'loans' },
  { label: 'Lenders', path: '/lenders', icon: 'Users', entity: 'lenders' },
  // Manage
  { label: 'Tasks', path: '/tasks', icon: 'CheckSquare', entity: 'tasks', group: 'Manage' },
  { label: 'Payments', path: '/payments', icon: 'CreditCard', entity: 'payments', group: 'Manage' },
  { label: 'Reports', path: '/reports', icon: 'BarChart3', entity: 'reports', group: 'Manage' },
  { label: 'Insights', path: '/analytics', icon: 'TrendingUp', entity: 'analytics', group: 'Manage' },
  { label: 'Loan Calculator', path: '/loan-preview', icon: 'Calculator', entity: 'loans', group: 'Manage' },
  { label: 'Exchange Rates', path: '/exchange-rates', icon: 'ArrowRightLeft', group: 'Manage' },
  { label: 'Portfolio Settings', path: '/portfolio-settings', icon: 'SlidersHorizontal', entity: 'settings', group: 'Manage' },
]

/* ─── Date & Time constants ─── */

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

export const DATE_FORMATS = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY — 25/04/2026' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY — 04/25/2026' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD — 2026-04-25' },
] as const

/* ─── Timezone constants ─── */

export const TIMEZONES = [
  'Africa/Harare', 'Africa/Johannesburg', 'Africa/Nairobi', 'Africa/Lagos', 'Africa/Cairo',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Sydney', 'Pacific/Auckland',
  'UTC',
] as const

/* ─── Lender / Payment constants ─── */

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
