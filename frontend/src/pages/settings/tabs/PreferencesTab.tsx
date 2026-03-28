import { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { syncAuthStoreTenant } from '../settings-utils'
import { FormField } from '../settings-components'
import { Pencil, X, DollarSign, Calendar, Hash, Globe, CalendarRange } from 'lucide-react'
import type { Tenant } from '@/types/tenant.types'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const COMMON_TIMEZONES = [
  'Africa/Harare', 'Africa/Johannesburg', 'Africa/Nairobi', 'Africa/Lagos', 'Africa/Cairo',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo',
  'Australia/Sydney', 'Pacific/Auckland',
  'UTC',
]

export function PreferencesTab({ tenant }: { tenant: Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    preferredCurrency: tenant.currency ?? '',
    timezone: tenant.timezone ?? 'Africa/Harare',
    fiscalYearStartMonth: tenant.fiscalYearStartMonth ?? 1,
    dateFormat: tenant.dateFormat ?? '',
    numberFormat: tenant.numberFormat ?? '',
  })

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({
        preferredCurrency: form.preferredCurrency || undefined,
        timezone: form.timezone || undefined,
        fiscalYearStartMonth: form.fiscalYearStartMonth,
        dateFormat: form.dateFormat || undefined,
        numberFormat: form.numberFormat || undefined,
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Localization updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({
      preferredCurrency: tenant.currency ?? '',
      timezone: tenant.timezone ?? 'Africa/Harare',
      fiscalYearStartMonth: tenant.fiscalYearStartMonth ?? 1,
      dateFormat: tenant.dateFormat ?? '',
      numberFormat: tenant.numberFormat ?? '',
    })
    setEditing(false)
  }

  const currencies = tenant.currency ? [tenant.currency] : []

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit localization">
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {!editing ? (
        <>
          <h3 className="text-sm font-semibold">Currency</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">All loan amounts, repayments, and reports in this portfolio will be displayed in this currency. If your lenders use different currencies, exchange rates will convert them automatically.</p>
          <hr className="mb-3 border-border" />
          {currencies.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {currencies.map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm font-medium">
                  <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                  {c}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No currency configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Timezone</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">Used for scheduling reminders, calculating due dates, and displaying times across your portfolio.</p>
          <hr className="mb-3 border-border" />
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <Globe className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="mt-0.5 text-sm font-medium">{tenant.timezone ?? 'Not set'}</p>
            </div>
          </div>

          <h3 className="mt-6 text-sm font-semibold">Fiscal Year Start</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">The month your financial year begins. Affects annual reports, summaries, and year-to-date calculations.</p>
          <hr className="mb-3 border-border" />
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <CalendarRange className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="mt-0.5 text-sm font-medium">{MONTHS[(tenant.fiscalYearStartMonth ?? 1) - 1]}</p>
            </div>
          </div>

          <h3 className="mt-6 text-sm font-semibold">Date Display</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">How dates appear across your portfolio — due dates, payment dates, and reports.</p>
          <hr className="mb-3 border-border" />
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="mt-0.5 text-sm font-medium">{tenant.dateFormat ?? 'Not set'}</p>
            </div>
          </div>

          <h3 className="mt-6 text-sm font-semibold">Number Display</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">How amounts and numbers are formatted — affects how balances, repayments, and totals are shown.</p>
          <hr className="mb-3 border-border" />
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
              <Hash className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="mt-0.5 text-sm font-medium">{tenant.numberFormat ?? 'Not set'}</p>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Currency</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">All loan amounts, repayments, and reports in this portfolio will be displayed in this currency. If your lenders use different currencies, exchange rates will convert them automatically.</p>
          <hr className="mb-1 border-border" />
          <FormField label="Currency Code" value={form.preferredCurrency} onChange={(v) => setForm((f) => ({ ...f, preferredCurrency: v }))} placeholder="e.g. USD" />

          <h3 className="mt-2 text-sm font-semibold">Timezone</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">Used for scheduling reminders, calculating due dates, and displaying times across your portfolio.</p>
          <hr className="mb-1 border-border" />
          <select
            value={form.timezone}
            onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
            ))}
          </select>

          <h3 className="mt-2 text-sm font-semibold">Fiscal Year Start</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">The month your financial year begins. Affects annual reports, summaries, and year-to-date calculations.</p>
          <hr className="mb-1 border-border" />
          <select
            value={form.fiscalYearStartMonth}
            onChange={(e) => setForm((f) => ({ ...f, fiscalYearStartMonth: parseInt(e.target.value) }))}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {MONTHS.map((month, i) => (
              <option key={month} value={i + 1}>{month}</option>
            ))}
          </select>

          <h3 className="mt-2 text-sm font-semibold">Date Display</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">How dates appear across your portfolio — due dates, payment dates, and reports.</p>
          <hr className="mb-1 border-border" />
          <div className="space-y-2">
            {['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map((fmt) => (
              <label key={fmt} className="flex items-center gap-3 cursor-pointer">
                <input type="radio" name="dateFormat" checked={form.dateFormat === fmt} onChange={() => setForm((f) => ({ ...f, dateFormat: fmt }))} className="h-4 w-4 border-input" />
                <span className="text-sm">{fmt}</span>
              </label>
            ))}
          </div>

          <h3 className="mt-2 text-sm font-semibold">Number Display</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">How amounts and numbers are formatted — affects how balances, repayments, and totals are shown.</p>
          <hr className="mb-1 border-border" />
          <div className="space-y-2">
            {['1,234.56 (comma thousands)', '1.234,56 (dot thousands)', '1 234.56 (space thousands)'].map((fmt) => (
              <label key={fmt} className="flex items-center gap-3 cursor-pointer">
                <input type="radio" name="numberFormat" checked={form.numberFormat === fmt} onChange={() => setForm((f) => ({ ...f, numberFormat: fmt }))} className="h-4 w-4 border-input" />
                <span className="text-sm">{fmt}</span>
              </label>
            ))}
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={handleSave} disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <button onClick={handleCancel} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
