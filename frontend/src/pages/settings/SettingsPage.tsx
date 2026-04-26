import { useState, useEffect } from 'react'
import axios from 'axios'
import { toast } from 'sonner'
import { useSearchParams } from 'react-router-dom'
import { useTenantInfo } from '@/hooks/useTenant'
import { cn } from '@/lib/utils'
import { StatusPill } from './settings-components'
import { BillingTab } from './tabs/BillingTab'
import { PlanUsageTab } from './tabs/PlanUsageTab'
import CommsConfigTab from './CommsConfigTab'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { usersApi } from '@/api/users.api'
import { tenantApi } from '@/api/tenant.api'
import { ROLE_LABELS } from '@/lib/constants'
import {
  Pencil, X, Sun, Moon, Monitor, ChevronRight, Shield, LogOut, Loader2,
  Globe, Bell, AlertTriangle, Clock, Mail, Users as UsersIcon, Save, Wallet,
} from 'lucide-react'
import { formatCurrency } from '@/lib/format'
import { CURRENCIES as CURRENCIES_FOR_PROFILE } from '@/lib/currency'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@/api/client'
import type { ApiResponse } from '@/types/api.types'
import { useActivePortfolio } from '@/stores/portfolio.store'

const ALL_TABS = ['Profile', 'Billing', 'Plan Usage', 'Advanced Settings'] as const
type Tab = (typeof ALL_TABS)[number]

export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') as Tab | null
  const [activeTab, setActiveTab] = useState<Tab>(
    tabParam && ALL_TABS.includes(tabParam as Tab) ? tabParam as Tab : 'Profile'
  )
  const { data: tenant } = useTenantInfo()

  useEffect(() => {
    const checkout = searchParams.get('checkout')
    const cancelled = searchParams.get('cancelled')
    const failed = searchParams.get('failed')

    if (checkout === 'success') {
      toast.success('Payment processing! Your plan will be upgraded shortly.')
      setSearchParams({ tab: 'Billing' }, { replace: true })
    } else if (cancelled === 'true') {
      toast.info('Payment was cancelled.')
      setSearchParams({ tab: 'Billing' }, { replace: true })
    } else if (failed === 'true') {
      toast.error('Payment failed. Please try again.')
      setSearchParams({ tab: 'Billing' }, { replace: true })
    }
  }, [])

  useEffect(() => {
    if (tabParam && ALL_TABS.includes(tabParam as Tab) && tabParam !== activeTab) {
      setActiveTab(tabParam as Tab)
    }
  }, [tabParam])

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, workspace, and billing.
        </p>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b">
        {ALL_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === tab
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab}
            {tab === 'Profile' && tenant && <StatusPill status={tenant.status} />}
          </button>
        ))}
      </div>

      {activeTab === 'Profile' && <ProfileSubTab />}
      {activeTab === 'Billing' && <BillingTab />}
      {activeTab === 'Plan Usage' && <PlanUsageTab />}
      {activeTab === 'Advanced Settings' && <AdvancedSettingsTab />}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Advanced Settings Tab — vertical sub-tabs
   ═══════════════════════════════════════════════════════ */

const ADVANCED_TABS = [
  { key: 'roles', label: 'Role Defaults', Icon: UsersIcon },
  { key: 'communication', label: 'Communication', Icon: Mail },
  { key: 'localization', label: 'Localization', Icon: Globe },
  { key: 'notifications', label: 'Notifications', Icon: Bell },
  { key: 'risk', label: 'Risk Thresholds', Icon: AlertTriangle },
  { key: 'reminders', label: 'Reminder Defaults', Icon: Clock },
  { key: 'exports', label: 'Export Defaults', Icon: Save },
] as const

type AdvancedTab = (typeof ADVANCED_TABS)[number]['key']

function AdvancedSettingsTab() {
  const [activeSubTab, setActiveSubTab] = useState<AdvancedTab>('roles')

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/10 px-4 py-3">
        <p className="text-xs text-blue-700 dark:text-blue-400">
          These settings apply as defaults across <strong>all portfolios you own</strong>. Individual portfolios can override these in their own settings.
        </p>
      </div>

      <div className="flex gap-6">
        {/* Vertical sidebar */}
        <nav className="hidden w-48 shrink-0 space-y-1 md:block">
          {ADVANCED_TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              onClick={() => setActiveSubTab(key)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors',
                activeSubTab === key
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>

        {/* Mobile: horizontal scroll */}
        <div className="flex gap-1 overflow-x-auto border-b pb-2 md:hidden">
          {ADVANCED_TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              onClick={() => setActiveSubTab(key)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                activeSubTab === key
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content area */}
        <div className="min-w-0 flex-1">
          {activeSubTab === 'roles' && <AccountRolesSubTab />}
          {activeSubTab === 'communication' && <CommsConfigTab />}
          {activeSubTab === 'localization' && <LocalizationSubTab />}
          {activeSubTab === 'notifications' && <NotificationsSubTab />}
          {activeSubTab === 'risk' && <RiskThresholdsSubTab />}
          {activeSubTab === 'reminders' && <ReminderDefaultsSubTab />}
          {activeSubTab === 'exports' && <ExportDefaultsSubTab />}
        </div>
      </div>
    </div>
  )
}

/* ─── Localization Sub-tab ─── */

const TIMEZONES = [
  'Africa/Harare', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Cairo',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Sao_Paulo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'Asia/Dubai', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo', 'Asia/Singapore',
  'Australia/Sydney', 'Pacific/Auckland',
]

const CURRENCIES = [
  'USD', 'EUR', 'GBP', 'ZAR', 'NGN', 'KES', 'TZS', 'UGX', 'GHS', 'BWP',
  'ZMW', 'MWK', 'MZN', 'AUD', 'CAD', 'JPY', 'CNY', 'INR', 'BRL', 'AED',
]

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function LocalizationSubTab() {
  const { data: tenant, refetch } = useTenantInfo()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    timezone: tenant?.timezone ?? 'Africa/Harare',
    preferredCurrency: tenant?.currency ?? 'USD',
    dateFormat: tenant?.dateFormat ?? 'DD/MM/YYYY',
    numberFormat: tenant?.numberFormat ?? '1,234.56',
    fiscalYearStartMonth: tenant?.fiscalYearStartMonth ?? 1,
  })

  useEffect(() => {
    if (tenant) {
      setForm({
        timezone: tenant.timezone ?? 'Africa/Harare',
        preferredCurrency: tenant.currency ?? 'USD',
        dateFormat: tenant.dateFormat ?? 'DD/MM/YYYY',
        numberFormat: tenant.numberFormat ?? '1,234.56',
        fiscalYearStartMonth: tenant.fiscalYearStartMonth ?? 1,
      })
    }
  }, [tenant])

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update(form)
      await refetch()
      toast.success('Localization settings saved')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Localization</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Default locale settings for new portfolios. Existing portfolios keep their own settings unless reset.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Timezone" value={form.timezone} onChange={(v) => setForm({ ...form, timezone: v })} options={TIMEZONES.map((tz) => ({ value: tz, label: tz }))} />
        <SelectField label="Currency" value={form.preferredCurrency} onChange={(v) => setForm({ ...form, preferredCurrency: v })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        <SelectField
          label="Date Format"
          value={form.dateFormat}
          onChange={(v) => setForm({ ...form, dateFormat: v })}
          options={[
            { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
            { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
            { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
          ]}
        />
        <SelectField
          label="Number Format"
          value={form.numberFormat}
          onChange={(v) => setForm({ ...form, numberFormat: v })}
          options={[
            { value: '1,234.56', label: '1,234.56' },
            { value: '1.234,56', label: '1.234,56' },
            { value: '1 234.56', label: '1 234.56' },
          ]}
        />
        <SelectField
          label="Fiscal Year Start"
          value={String(form.fiscalYearStartMonth)}
          onChange={(v) => setForm({ ...form, fiscalYearStartMonth: parseInt(v) })}
          options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
        />
      </div>

      <SaveButton saving={saving} onClick={handleSave} />
    </div>
  )
}

/* ─── Notifications Sub-tab ─── */

function NotificationsSubTab() {
  const { data: tenant, refetch } = useTenantInfo()
  const [saving, setSaving] = useState(false)
  const [channel, setChannel] = useState(tenant?.notificationChannel ?? 'email')

  useEffect(() => {
    if (tenant) setChannel(tenant.notificationChannel ?? 'email')
  }, [tenant])

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({ notificationChannel: channel })
      await refetch()
      toast.success('Notification settings saved')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const channels = [
    { value: 'email', label: 'Email', description: 'Send notifications via email' },
    { value: 'sms', label: 'SMS', description: 'Send notifications via SMS' },
    { value: 'both', label: 'Email + SMS', description: 'Send via both channels' },
    { value: 'in_app', label: 'In-App Only', description: 'Only show in-app notifications' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Notification Channels</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Default notification delivery channel for reminders, alerts, and system messages across all portfolios.
        </p>
      </div>

      <div className="space-y-2">
        {channels.map((ch) => (
          <label
            key={ch.value}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors',
              channel === ch.value
                ? 'border-primary bg-primary/5'
                : 'border-input hover:bg-accent/50'
            )}
          >
            <input
              type="radio"
              name="notificationChannel"
              value={ch.value}
              checked={channel === ch.value}
              onChange={() => setChannel(ch.value)}
              className="accent-primary"
            />
            <div>
              <p className="text-sm font-medium">{ch.label}</p>
              <p className="text-xs text-muted-foreground">{ch.description}</p>
            </div>
          </label>
        ))}
      </div>

      <SaveButton saving={saving} onClick={handleSave} />
    </div>
  )
}

/* ─── Risk Thresholds Sub-tab ─── */

function RiskThresholdsSubTab() {
  const { data: tenant, refetch } = useTenantInfo()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    greenMaxRate: tenant?.defaultVerdictGreenMaxRate ?? '6.00',
    greenMaxTenor: tenant?.defaultVerdictGreenMaxTenor ?? 12,
    amberMaxRate: tenant?.defaultVerdictAmberMaxRate ?? '10.00',
    amberMaxTenor: tenant?.defaultVerdictAmberMaxTenor ?? 24,
  })

  useEffect(() => {
    if (tenant) {
      setForm({
        greenMaxRate: tenant.defaultVerdictGreenMaxRate ?? '6.00',
        greenMaxTenor: tenant.defaultVerdictGreenMaxTenor ?? 12,
        amberMaxRate: tenant.defaultVerdictAmberMaxRate ?? '10.00',
        amberMaxTenor: tenant.defaultVerdictAmberMaxTenor ?? 24,
      })
    }
  }, [tenant])

  const handleSave = async () => {
    const greenRate = parseFloat(form.greenMaxRate)
    const amberRate = parseFloat(form.amberMaxRate)
    if (isNaN(greenRate) || isNaN(amberRate)) {
      toast.error('Interest rates must be valid numbers')
      return
    }
    if (greenRate >= amberRate) {
      toast.error('Green threshold must be lower than amber')
      return
    }
    if (form.greenMaxTenor >= form.amberMaxTenor) {
      toast.error('Green tenor must be lower than amber')
      return
    }
    setSaving(true)
    try {
      await tenantApi.update({
        defaultVerdictGreenMaxRate: greenRate,
        defaultVerdictGreenMaxTenor: form.greenMaxTenor,
        defaultVerdictAmberMaxRate: amberRate,
        defaultVerdictAmberMaxTenor: form.amberMaxTenor,
      })
      await refetch()
      toast.success('Risk thresholds saved')
    } catch {
      toast.error('Failed to save thresholds')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Risk Thresholds</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Default loan risk classification thresholds used in the loan calculator and portfolio analytics. Loans are classified as Green, Amber, or Red based on interest rate and tenor.
        </p>
      </div>

      {/* Green zone */}
      <div className="rounded-lg border border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/10 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-green-500" />
          <p className="text-sm font-semibold text-green-800 dark:text-green-300">Green — Low Risk</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="Max Interest Rate (%)" value={form.greenMaxRate} onChange={(v) => setForm({ ...form, greenMaxRate: v })} />
          <NumberField label="Max Tenor (months)" value={String(form.greenMaxTenor)} onChange={(v) => setForm({ ...form, greenMaxTenor: parseInt(v) || 0 })} />
        </div>
      </div>

      {/* Amber zone */}
      <div className="rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-900/10 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-amber-500" />
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Amber — Medium Risk</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="Max Interest Rate (%)" value={form.amberMaxRate} onChange={(v) => setForm({ ...form, amberMaxRate: v })} />
          <NumberField label="Max Tenor (months)" value={String(form.amberMaxTenor)} onChange={(v) => setForm({ ...form, amberMaxTenor: parseInt(v) || 0 })} />
        </div>
      </div>

      {/* Red zone info */}
      <div className="rounded-lg border border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-900/10 p-4">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-red-500" />
          <p className="text-sm font-semibold text-red-800 dark:text-red-300">Red — High Risk</p>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Anything above the amber thresholds is classified as high risk.</p>
      </div>

      <SaveButton saving={saving} onClick={handleSave} />
    </div>
  )
}

/* ─── Reminder Defaults Sub-tab ─── */

function ReminderDefaultsSubTab() {
  const { data: tenant, refetch } = useTenantInfo()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    taskReminderDaysBefore: tenant?.taskReminderDaysBefore ?? 3,
    quietHoursStart: tenant?.defaultQuietHoursStart ?? '22:00',
    quietHoursEnd: tenant?.defaultQuietHoursEnd ?? '07:00',
    maxRemindersPerLoan: tenant?.defaultMaxRemindersPerLoan ?? 5,
  })

  useEffect(() => {
    if (tenant) {
      setForm({
        taskReminderDaysBefore: tenant.taskReminderDaysBefore ?? 3,
        quietHoursStart: tenant.defaultQuietHoursStart ?? '22:00',
        quietHoursEnd: tenant.defaultQuietHoursEnd ?? '07:00',
        maxRemindersPerLoan: tenant.defaultMaxRemindersPerLoan ?? 5,
      })
    }
  }, [tenant])

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({
        taskReminderDaysBefore: form.taskReminderDaysBefore,
        defaultQuietHoursStart: form.quietHoursStart,
        defaultQuietHoursEnd: form.quietHoursEnd,
        defaultMaxRemindersPerLoan: form.maxRemindersPerLoan,
      })
      await refetch()
      toast.success('Reminder defaults saved')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Reminder Defaults</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Default reminder timing and delivery constraints. Portfolios inherit these unless they set their own.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm text-muted-foreground">Task Reminder (days before due)</label>
          <input
            type="number"
            min={1}
            max={30}
            value={form.taskReminderDaysBefore}
            onChange={(e) => setForm({ ...form, taskReminderDaysBefore: parseInt(e.target.value) || 3 })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-muted-foreground">Max Reminders Per Loan</label>
          <input
            type="number"
            min={1}
            max={20}
            value={form.maxRemindersPerLoan}
            onChange={(e) => setForm({ ...form, maxRemindersPerLoan: parseInt(e.target.value) || 5 })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm font-medium">Quiet Hours</p>
        <p className="mb-3 text-xs text-muted-foreground">No reminders will be sent during this window.</p>
        <div className="flex items-center gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">From</label>
            <input
              type="time"
              value={form.quietHoursStart}
              onChange={(e) => setForm({ ...form, quietHoursStart: e.target.value })}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <span className="mt-5 text-muted-foreground">to</span>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Until</label>
            <input
              type="time"
              value={form.quietHoursEnd}
              onChange={(e) => setForm({ ...form, quietHoursEnd: e.target.value })}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      </div>

      <SaveButton saving={saving} onClick={handleSave} />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Profile Tab
   ═══════════════════════════════════════════════════════ */

/* ─── Export Defaults Sub-tab ─── */

function ExportDefaultsSubTab() {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Export Defaults</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure which fields are available for export across all your portfolios. Individual portfolios can further restrict these in their own Export Config settings.
        </p>
      </div>

      <div className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/10 px-4 py-3">
        <p className="text-xs text-blue-700 dark:text-blue-400">
          Export field configuration is managed per portfolio in <a href="/portfolio-settings" className="font-medium underline">Portfolio Settings → Export Config</a>.
          Account-level defaults coming soon — for now, configure each portfolio individually.
        </p>
      </div>

      <div className="rounded-lg border bg-card p-5">
        <h4 className="text-sm font-semibold mb-3">Available Report Types</h4>
        <div className="space-y-2 text-sm">
          {[
            { label: 'Loan Book', desc: 'All loans — status, terms, balances, repaid, outstanding' },
            { label: 'Lender Statement', desc: 'Per-lender breakdown of borrowing and repayments' },
            { label: 'Payment History', desc: 'All recorded payments with verification status' },
            { label: 'Repayment Schedule', desc: 'Upcoming repayments by date, filterable by lender and status' },
          ].map((r) => (
            <div key={r.label} className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-muted/30">
              <div>
                <p className="font-medium">{r.label}</p>
                <p className="text-xs text-muted-foreground">{r.desc}</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                Enabled
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ProfileSubTab() {
  const user = useAuthStore((s) => s.user)
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const logout = useAuthStore((s) => s.logout)

  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState(user?.firstName ?? '')
  const [lastName, setLastName] = useState(user?.lastName ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [saving, setSaving] = useState(false)
  const [revokingAll, setRevokingAll] = useState(false)

  if (!user) return null

  const handleStartEdit = () => {
    setFirstName(user.firstName)
    setLastName(user.lastName)
    setPhone(user.phone ?? '')
    setEditing(true)
  }

  const handleSaveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required')
      return
    }
    setSaving(true)
    try {
      const response = await usersApi.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || undefined,
      })
      const updated = response.data.data
      useAuthStore.getState().setAuth(
        useAuthStore.getState().accessToken!,
        { ...user, firstName: updated.firstName, lastName: updated.lastName, phone: updated.phone },
        useAuthStore.getState().tenant!
      )
      toast.success('Profile updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelEdit = () => {
    setFirstName(user.firstName)
    setLastName(user.lastName)
    setPhone(user.phone ?? '')
    setEditing(false)
  }

  const handleRevokeAllSessions = async () => {
    if (!confirm('This will log you out of all devices, including this one. Continue?')) return
    setRevokingAll(true)
    try {
      const token = useAuthStore.getState().accessToken
      await axios.delete(`${import.meta.env.VITE_API_URL || ''}/api/iam/v1/users/${user.id}/sessions`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true,
      })
      toast.success('All sessions revoked. Logging out...')
      setTimeout(() => logout(), 1500)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to revoke sessions')
      setRevokingAll(false)
    }
  }

  return (
    <div className="space-y-6">
      <Section
        title="Profile"
        action={
          !editing ? (
            <button onClick={handleStartEdit} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit profile">
              <Pencil className="h-4 w-4" />
            </button>
          ) : (
            <button onClick={handleCancelEdit} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
              <X className="h-4 w-4" />
            </button>
          )
        }
      >
        <div className="mb-4 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground">
            {user.firstName.charAt(0)}{user.lastName.charAt(0)}
          </div>
          <div>
            <p className="font-semibold">{user.firstName} {user.lastName}</p>
            <p className="text-sm text-muted-foreground">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        {!editing ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldDisplay label="First Name" value={user.firstName} />
            <FieldDisplay label="Last Name" value={user.lastName} />
            <FieldDisplay label="Email" value={user.email} />
            <FieldDisplay label="Phone" value={user.phone ?? 'Not provided'} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-firstName" className="mb-1 block text-sm text-muted-foreground">First Name</label>
                <input id="edit-firstName" type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div>
                <label htmlFor="edit-lastName" className="mb-1 block text-sm text-muted-foreground">Last Name</label>
                <input id="edit-lastName" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-muted-foreground">Email</label>
                <p className="flex h-10 items-center rounded-md border border-input bg-muted/50 px-3 text-sm text-muted-foreground">{user.email}</p>
              </div>
              <div>
                <label htmlFor="edit-phone" className="mb-1 block text-sm text-muted-foreground">Phone</label>
                <input id="edit-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 234 567 8900" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleSaveProfile} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save changes'}
              </button>
              <button onClick={handleCancelEdit} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
            </div>
          </div>
        )}
      </Section>

      <FinancialProfileSection />

      <Section title="Appearance">
        <p className="mb-4 text-sm text-muted-foreground">Choose how RepayIntel looks to you.</p>
        <div className="flex gap-3">
          {([
            { value: 'light', label: 'Light', Icon: Sun },
            { value: 'dark', label: 'Dark', Icon: Moon },
            { value: 'system', label: 'System', Icon: Monitor },
          ] as const).map(({ value, label, Icon }) => (
            <button
              key={value}
              onClick={() => setTheme(value)}
              className={cn(
                'flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors',
                theme === value
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-input text-muted-foreground hover:bg-accent'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </Section>

      <TwoFactorSection />

      <Section title="Sessions">
        <p className="mb-4 text-sm text-muted-foreground">
          Manage your active login sessions across all devices. If you suspect unauthorized access, revoke all sessions to force re-authentication everywhere.
        </p>
        <button
          onClick={handleRevokeAllSessions}
          disabled={revokingAll}
          className="flex items-center gap-2 rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
        >
          {revokingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
          {revokingAll ? 'Revoking sessions...' : 'Log out all devices'}
        </button>
      </Section>

      <Section title="Privacy">
        <p className="mb-4 text-sm text-muted-foreground">Learn how your information is protected.</p>
        <div className="space-y-3">
          <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent">
            Privacy Policy
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </a>
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-lg border p-4 text-sm font-medium transition-colors hover:bg-accent">
            Terms of Service
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </a>
        </div>
      </Section>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Two-Factor Authentication
   ═══════════════════════════════════════════════════════ */

function TwoFactorSection() {
  const user = useAuthStore((s) => s.user)
  const [step, setStep] = useState<'idle' | 'setup' | 'disable'>('idle')
  const [qrCodeUri, setQrCodeUri] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  if (!user) return null

  const handleSetup = async () => {
    setIsLoading(true)
    setError('')
    try {
      const response = await usersApi.setup2fa()
      setSecret(response.data.data.secret)
      setQrCodeUri(response.data.data.qrCodeUri)
      setStep('setup')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to initiate 2FA setup')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify = async () => {
    if (code.length !== 6) return
    setIsLoading(true)
    setError('')
    try {
      await usersApi.verify2fa(code)
      toast.success('Two-factor authentication enabled successfully')
      useAuthStore.getState().setAuth(useAuthStore.getState().accessToken!, { ...user, is2faEnabled: true }, useAuthStore.getState().tenant!)
      setStep('idle'); setCode(''); setSecret(''); setQrCodeUri('')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid verification code')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisable = async () => {
    if (code.length !== 6) return
    setIsLoading(true)
    setError('')
    try {
      await usersApi.disable2fa(code)
      toast.success('Two-factor authentication disabled')
      useAuthStore.getState().setAuth(useAuthStore.getState().accessToken!, { ...user, is2faEnabled: false }, useAuthStore.getState().tenant!)
      setStep('idle'); setCode('')
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid verification code')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => { setStep('idle'); setCode(''); setError(''); setSecret(''); setQrCodeUri('') }

  return (
    <Section title="Two-Factor Authentication">
      {step === 'idle' && (
        <>
          <p className="mb-4 text-sm text-muted-foreground">
            {user.is2faEnabled ? 'Two-factor authentication is enabled on your account.' : 'Add an extra layer of security by enabling two-factor authentication.'}
          </p>
          <div className="flex items-center gap-3">
            <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', user.is2faEnabled ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200')}>
              {user.is2faEnabled ? 'Enabled' : 'Disabled'}
            </span>
            {user.is2faEnabled ? (
              <button onClick={() => { setStep('disable'); setCode(''); setError('') }} className="rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5">Disable 2FA</button>
            ) : (
              <button onClick={handleSetup} disabled={isLoading} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">{isLoading ? 'Setting up...' : 'Enable 2FA'}</button>
            )}
          </div>
        </>
      )}

      {step === 'setup' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Scan the QR code with your authenticator app, then enter the 6-digit code.</p>
          <div className="flex justify-center">
            <div className="rounded-lg border bg-white p-4">
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrCodeUri)}`} alt="2FA QR Code" className="h-[200px] w-[200px]" />
            </div>
          </div>
          <div className="rounded-lg border bg-muted/50 p-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Can't scan? Enter this key manually:</p>
            <p className="select-all break-all font-mono text-sm font-medium">{secret}</p>
          </div>
          <div className="space-y-2">
            <label htmlFor="verify-code" className="text-sm font-medium">Verification Code</label>
            <input id="verify-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="000000" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-3">
            <button onClick={handleVerify} disabled={isLoading || code.length !== 6} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">{isLoading ? 'Verifying...' : 'Verify and enable'}</button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}

      {step === 'disable' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Enter the 6-digit code from your authenticator app to disable 2FA.</p>
          <div className="space-y-2">
            <label htmlFor="disable-code" className="text-sm font-medium">Authentication Code</label>
            <input id="disable-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-center text-lg tracking-widest ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="000000" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-3">
            <button onClick={handleDisable} disabled={isLoading || code.length !== 6} className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50">{isLoading ? 'Disabling...' : 'Disable 2FA'}</button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </Section>
  )
}

/* ═══════════════════════════════════════════════════════
   Account Roles (moved into Advanced Settings)
   ═══════════════════════════════════════════════════════ */

interface IamRole {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Record<string, any>
}

interface ResourceSchema {
  key: string
  label: string
  actions: { key: string; label: string; description: string }[]
  fields: { key: string; label: string; description: string; defaultTier: string; isSensitive?: boolean }[]
}

/** Maps simplified UI options → backend JSONB tier values */
const VISIBILITY_OPTIONS = {
  hidden: { label: 'Hidden', description: 'Not shown to this role', backendValue: 'hidden' },
  masked: { label: 'Masked', description: 'Shown partially (e.g. ****1234)', backendValue: 'reference' },
  visible: { label: 'Visible', description: 'Fully visible to this role', backendValue: 'full' },
} as const

type VisibilityKey = keyof typeof VISIBILITY_OPTIONS

/** Maps backend tier value back to UI option */
function tierToVisibility(tier: string): VisibilityKey {
  if (tier === 'hidden') return 'hidden'
  if (tier === 'reference') return 'masked'
  return 'visible' // basic, standard, full all mean visible
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  'Admin': 'Full control over all portfolio resources, settings, and members.',
  'Finance': 'View/edit loans, record payments, view reports, export data.',
  'Loan Officer': 'Create and manage loans, onboard lenders, manage tasks.',
}

function AccountRolesSubTab() {
  const portfolio = useActivePortfolio()
  const queryClient = useQueryClient()
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)
  const [expandedResource, setExpandedResource] = useState<string | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [localPerms, setLocalPerms] = useState<Record<string, any>>({})

  const rolesQuery = useQuery({
    queryKey: ['account-iam-roles', portfolio?.id],
    queryFn: () => apiClient.get<ApiResponse<IamRole[]>>(`/portfolios/${portfolio!.id}/roles`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  const schemaQuery = useQuery({
    queryKey: ['account-roles-schema', portfolio?.id],
    queryFn: () => apiClient.get<ApiResponse<ResourceSchema[]>>(`/portfolios/${portfolio!.id}/roles/schema`).then((r) => r.data.data),
    enabled: !!portfolio?.id,
  })

  const saveMutation = useMutation({
    mutationFn: (payload: { roleId: string; permissions: Record<string, any> }) =>
      apiClient.patch<ApiResponse<IamRole>>(`/portfolios/${portfolio!.id}/roles/${payload.roleId}/permissions`, { permissions: payload.permissions }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account-iam-roles', portfolio?.id] })
      toast.success('Role permissions saved')
      setDirty(false)
    },
    onError: () => toast.error('Failed to save permissions'),
  })

  const roles = rolesQuery.data ?? []
  const schema = schemaQuery.data ?? []

  useEffect(() => {
    if (roles.length > 0 && !initialized) {
      setSelectedRoleId(roles[0].id)
      setLocalPerms({ ...roles[0].permissions })
      setInitialized(true)
    }
  }, [roles, initialized])

  const selectedRole = roles.find((r) => r.id === selectedRoleId)

  const selectRole = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId)
    setSelectedRoleId(roleId)
    setLocalPerms(role ? { ...role.permissions } : {})
    setExpandedResource(null)
    setDirty(false)
  }

  const toggleResource = (resourceKey: string) => {
    const current = localPerms[resourceKey] as any
    const isEnabled = current?.enabled ?? false
    setLocalPerms({
      ...localPerms,
      [resourceKey]: { ...current, enabled: !isEnabled, actions: isEnabled ? [] : (current?.actions ?? []) },
    })
    setDirty(true)
  }

  const toggleAction = (resourceKey: string, actionKey: string) => {
    const current = localPerms[resourceKey] as any ?? { enabled: true, actions: [] }
    const actions: string[] = current.actions ?? []
    const newActions = actions.includes(actionKey)
      ? actions.filter((a: string) => a !== actionKey)
      : [...actions, actionKey]
    setLocalPerms({
      ...localPerms,
      [resourceKey]: { ...current, enabled: true, actions: newActions },
    })
    setDirty(true)
  }

  const setFieldTier = (resourceKey: string, fieldKey: string, tier: string) => {
    const current = localPerms[resourceKey] as any ?? {}
    const fv = current.fieldVisibility ?? {}
    setLocalPerms({
      ...localPerms,
      [resourceKey]: { ...current, fieldVisibility: { ...fv, [fieldKey]: tier } },
    })
    setDirty(true)
  }

  const handleSave = () => {
    if (!selectedRoleId) return
    saveMutation.mutate({ roleId: selectedRoleId, permissions: localPerms })
  }

  const handleDiscard = () => {
    if (selectedRole) {
      setLocalPerms({ ...selectedRole.permissions })
      setDirty(false)
    }
  }

  if (!portfolio) {
    return <p className="text-sm text-muted-foreground">Select a portfolio to manage role defaults.</p>
  }

  if (rolesQuery.isLoading || schemaQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading roles...</p>
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-semibold">Role Defaults</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure the default permissions for each role. Toggle resources and actions on or off. Changes apply across all your portfolios.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {roles.map((role) => (
          <button
            key={role.id}
            onClick={() => selectRole(role.id)}
            className={cn(
              'rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              selectedRoleId === role.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
            )}
          >
            {role.name}
          </button>
        ))}
      </div>

      {selectedRole && (
        <>
          <div className="rounded-lg border bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-medium">{selectedRole.name}</p>
              {dirty && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {ROLE_DESCRIPTIONS[selectedRole.name] ?? selectedRole.description ?? 'No description'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Resources & Actions</p>
            {schema.map((resource) => {
              const perms = localPerms[resource.key] as any
              const isEnabled = perms?.enabled ?? false
              const actions: string[] = perms?.actions ?? []
              const isExpanded = expandedResource === resource.key

              return (
                <div key={resource.key} className={cn('rounded-lg border bg-card transition-opacity', !isEnabled && 'opacity-50')}>
                  <div className="flex items-center justify-between px-4 py-3">
                    <button
                      onClick={() => setExpandedResource(isExpanded ? null : resource.key)}
                      className="flex flex-1 items-center gap-2 text-left"
                    >
                      <ChevronRight className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', isExpanded && 'rotate-90')} />
                      <p className="text-sm font-medium">{resource.label}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {isEnabled ? `${actions.length}/${resource.actions.length} actions` : 'off'}
                      </span>
                    </button>
                    {/* Enable/disable toggle */}
                    <button
                      onClick={() => toggleResource(resource.key)}
                      className={cn(
                        'relative h-5 w-9 rounded-full transition-colors',
                        isEnabled ? 'bg-primary' : 'bg-muted-foreground/30'
                      )}
                      aria-label={`Toggle ${resource.label}`}
                    >
                      <span className={cn(
                        'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                        isEnabled ? 'left-[18px]' : 'left-0.5'
                      )} />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-border px-4 py-4 space-y-5">
                      {/* Actions matrix */}
                      <div>
                        <p className="mb-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Actions</p>
                        <div className="grid gap-1">
                          {resource.actions.map((action) => {
                            const active = actions.includes(action.key)
                            return (
                              <label
                                key={action.key}
                                className={cn(
                                  'flex items-center gap-3 rounded-md px-3 py-2 text-xs transition-colors',
                                  isEnabled ? 'cursor-pointer hover:bg-accent/50' : 'cursor-not-allowed opacity-50',
                                  active && 'bg-primary/5'
                                )}
                              >
                                <input
                                  type="checkbox"
                                  checked={active}
                                  onChange={() => toggleAction(resource.key, action.key)}
                                  disabled={!isEnabled}
                                  className="h-3.5 w-3.5 rounded border-input accent-primary"
                                />
                                <span className={cn('font-medium', active ? 'text-foreground' : 'text-muted-foreground')}>{action.label}</span>
                                <span className="text-muted-foreground/60">{action.description}</span>
                              </label>
                            )
                          })}
                        </div>
                      </div>

                      {/* Field visibility */}
                      {resource.fields.length > 0 && (
                        <div>
                          <p className="mb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Field Visibility</p>
                          <p className="mb-3 text-[10px] text-muted-foreground">
                            Control which fields this role can see. Sensitive fields (marked with a shield) can also be masked.
                          </p>
                          <div className="space-y-1.5">
                            {resource.fields.map((field) => {
                              const rawTier = (perms?.fieldVisibility ?? {})[field.key] ?? field.defaultTier
                              const currentVis = tierToVisibility(rawTier)
                              const isSensitive = field.isSensitive ?? false
                              const options: VisibilityKey[] = isSensitive ? ['hidden', 'masked', 'visible'] : ['hidden', 'visible']

                              return (
                                <div key={field.key} className={cn('flex items-center justify-between rounded-md px-3 py-2', currentVis === 'hidden' ? 'bg-red-50/50 dark:bg-red-900/5' : '')}>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-muted-foreground">{field.label}</span>
                                    {isSensitive && (
                                      <Shield className="h-3 w-3 text-amber-500" />
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {options.map((optKey) => {
                                      const opt = VISIBILITY_OPTIONS[optKey]
                                      const isActive = currentVis === optKey
                                      return (
                                        <button
                                          key={optKey}
                                          onClick={() => setFieldTier(resource.key, field.key, opt.backendValue)}
                                          disabled={!isEnabled}
                                          title={opt.description}
                                          className={cn(
                                            'rounded-md px-2.5 py-1 text-[10px] font-medium transition-all',
                                            isActive && optKey === 'hidden' && 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
                                            isActive && optKey === 'masked' && 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
                                            isActive && optKey === 'visible' && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
                                            !isActive && 'text-muted-foreground/50 hover:bg-accent hover:text-muted-foreground',
                                            !isEnabled && 'cursor-not-allowed opacity-40'
                                          )}
                                        >
                                          {opt.label}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Save / Discard bar */}
          {dirty && (
            <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/10 px-4 py-3">
              <p className="flex-1 text-xs text-amber-700 dark:text-amber-400">You have unsaved changes to <strong>{selectedRole.name}</strong> permissions.</p>
              <button
                onClick={handleDiscard}
                className="rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
              >
                Discard
              </button>
              <button
                onClick={handleSave}
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {saveMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                {saveMutation.isPending ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   Financial Profile
   ═══════════════════════════════════════════════════════ */

function FinancialProfileSection() {
  const user = useAuthStore((s) => s.user)
  const incomeCcy = user?.incomeCurrency ?? 'USD'
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [incomeCurrency, setIncomeCurrency] = useState('')
  const [income, setIncome] = useState('')
  const [expenses, setExpenses] = useState('')
  const [ratio, setRatio] = useState('')

  if (!user) return null

  const hasProfile = user.monthlyIncome != null
  const disposable = hasProfile ? (parseFloat(user.monthlyIncome!) - parseFloat(user.monthlyExpenses ?? '0')) : null
  const maxSafe = disposable != null && user.safeInstallmentRatio ? disposable * parseFloat(user.safeInstallmentRatio) : null

  const handleStartEdit = () => {
    setIncomeCurrency(user.incomeCurrency ?? 'USD')
    setIncome(user.monthlyIncome ?? '')
    setExpenses(user.monthlyExpenses ?? '')
    setRatio(user.safeInstallmentRatio ?? '0.25')
    setEditing(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await usersApi.updateProfile({
        incomeCurrency: incomeCurrency || undefined,
        monthlyIncome: income || undefined,
        monthlyExpenses: expenses || undefined,
        safeInstallmentRatio: ratio || undefined,
      })
      const current = useAuthStore.getState()
      useAuthStore.getState().setAuth(current.accessToken!, {
        ...current.user!,
        incomeCurrency: incomeCurrency || undefined,
        monthlyIncome: income || undefined,
        monthlyExpenses: expenses || undefined,
        safeInstallmentRatio: ratio || undefined,
      }, current.tenant!)
      toast.success('Financial profile updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Section
      title="Financial Profile"
      action={
        !editing ? (
          <button onClick={handleStartEdit} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit financial profile">
            <Pencil className="h-4 w-4" />
          </button>
        ) : null
      }
    >
      {!editing ? (
        hasProfile ? (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Currency</p>
                <p className="mt-1 text-lg font-semibold">{incomeCcy}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Monthly Income</p>
                <p className="mt-1 text-lg font-semibold">{formatCurrency(user.monthlyIncome!, incomeCcy, 0)}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Monthly Expenses</p>
                <p className="mt-1 text-lg font-semibold">{formatCurrency(user.monthlyExpenses ?? '0', incomeCcy, 0)}</p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-xs font-medium text-muted-foreground">Max Safe Instalment</p>
                <p className="mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400">{maxSafe != null ? formatCurrency(maxSafe, incomeCcy, 0) : '—'}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{((parseFloat(user.safeInstallmentRatio ?? '0.25')) * 100).toFixed(0)}% of {disposable != null ? formatCurrency(disposable, incomeCcy, 0) : '—'} disposable</p>
              </div>
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              For affordability checks in portfolios with a different currency, set the conversion on the{' '}
              <a href="/exchange-rates" className="text-primary hover:underline">Exchange Rates page</a>.
            </p>
          </>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-dashed p-4">
            <Wallet className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-sm font-medium">No financial profile configured</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Set your income and expenses to see affordability checks when creating loans.</p>
              <button onClick={handleStartEdit} className="mt-2 text-xs font-medium text-primary hover:underline">Set up now</button>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Used to calculate whether you can afford a new loan. Amounts will be auto-converted to each portfolio's currency.</p>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Income Currency</label>
              <select value={incomeCurrency} onChange={(e) => setIncomeCurrency(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {CURRENCIES_FOR_PROFILE.map((c) => <option key={c.code} value={c.code}>{c.symbol} {c.code}</option>)}
              </select>
              <p className="text-[11px] text-muted-foreground">Currency your income is received in</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Monthly Income</label>
              <input type="number" step="0.01" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="0.00" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Monthly Expenses</label>
              <input type="number" step="0.01" value={expenses} onChange={(e) => setExpenses(e.target.value)} placeholder="0.00" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Safe Instalment Ratio</label>
              <div className="relative">
                <input type="number" step="0.01" min="0" max="1" value={ratio} onChange={(e) => setRatio(e.target.value)} placeholder="0.25" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{ratio ? `${(parseFloat(ratio) * 100).toFixed(0)}%` : ''}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">Max % of disposable income for loan repayments</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </Section>
  )
}

/* ═══════════════════════════════════════════════════════
   Shared Components
   ═══════════════════════════════════════════════════════ */

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}

function FieldDisplay({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  )
}

function SelectField({ label, value, onChange, options }: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div>
      <label className="mb-1 block text-sm text-muted-foreground">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  )
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="mb-1 block text-sm text-muted-foreground">{label}</label>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  )
}

function SaveButton({ saving, onClick }: { saving: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={saving}
      className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
    >
      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
      {saving ? 'Saving...' : 'Save changes'}
    </button>
  )
}
