import { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { syncAuthStoreTenant } from '../settings-utils'
import { FormField } from '../settings-components'
import { Pencil, X, DollarSign, Bell, Calendar, Hash } from 'lucide-react'
import type { Tenant } from '@/types/tenant.types'

export function PreferencesTab({ tenant }: { tenant: Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    preferredCurrency: tenant.currency ?? '',
    notificationChannel: (() => {
      const ch = tenant.notificationChannel ?? ''
      if (ch === 'both' || ch === 'sms_email') return 'email,sms'
      return ch
    })(),
    dateFormat: tenant.dateFormat ?? '',
    numberFormat: tenant.numberFormat ?? '',
  })

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({
        preferredCurrency: form.preferredCurrency || undefined,
        notificationChannel: form.notificationChannel || undefined,
        dateFormat: form.dateFormat || undefined,
        numberFormat: form.numberFormat || undefined,
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Preferences updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    const ch = tenant.notificationChannel ?? ''
    setForm({
      preferredCurrency: tenant.currency ?? '',
      notificationChannel: (ch === 'both' || ch === 'sms_email') ? 'email,sms' : ch,
      dateFormat: tenant.dateFormat ?? '',
      numberFormat: tenant.numberFormat ?? '',
    })
    setEditing(false)
  }

  const currencies = tenant.currency ? [tenant.currency] : []
  const CHANNEL_LABELS: Record<string, string> = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' }
  const channels: string[] = (() => {
    const ch = tenant.notificationChannel
    if (!ch) return []
    // Normalise legacy values
    if (ch === 'both' || ch === 'sms_email') return ['Email', 'SMS']
    return ch.split(',').map((c) => CHANNEL_LABELS[c.trim()] ?? c.trim()).filter(Boolean)
  })()

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit preferences">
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
          <h3 className="text-sm font-semibold">Supported Currencies</h3>
          <hr className="mt-2 mb-3 border-border" />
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
            <p className="text-sm text-muted-foreground">No currencies configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Notification Channels</h3>
          <hr className="mt-2 mb-3 border-border" />
          {channels.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {channels.map((ch) => (
                <span key={ch} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/50 px-3 py-1.5 text-sm font-medium">
                  <Bell className="h-3.5 w-3.5 text-muted-foreground" />
                  {ch}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No notification channels configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Formatting</h3>
          <hr className="mt-2 mb-3 border-border" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Date Format</p>
                <p className="mt-0.5 text-sm font-medium">{tenant.dateFormat ?? 'Not set'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <Hash className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Number Format</p>
                <p className="mt-0.5 text-sm font-medium">{tenant.numberFormat ?? 'Not set'}</p>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Supported Currencies</h3>
          <hr className="mb-1 border-border" />
          <FormField label="Currency Code" value={form.preferredCurrency} onChange={(v) => setForm((f) => ({ ...f, preferredCurrency: v }))} placeholder="e.g. USD" />

          <h3 className="mt-2 text-sm font-semibold">Notification Channels</h3>
          <hr className="mb-1 border-border" />
          <div className="space-y-2">
            {[
              { value: 'email', label: 'Email' },
              { value: 'sms', label: 'SMS' },
            ].map((opt) => {
              const selected = form.notificationChannel.split(',').map((s) => s.trim()).filter(Boolean)
              const isChecked = selected.includes(opt.value)
              return (
                <label key={opt.value} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {
                      const next = isChecked ? selected.filter((v) => v !== opt.value) : [...selected, opt.value]
                      setForm((f) => ({ ...f, notificationChannel: next.join(',') }))
                    }}
                    className="h-4 w-4 border-input rounded"
                  />
                  <span className="text-sm">{opt.label}</span>
                </label>
              )
            })}
          </div>

          <h3 className="mt-2 text-sm font-semibold">Formatting</h3>
          <hr className="mb-1 border-border" />
          <div className="space-y-3">
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Date Format</p>
              <div className="space-y-2">
                {['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map((fmt) => (
                  <label key={fmt} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="dateFormat"
                      checked={form.dateFormat === fmt}
                      onChange={() => setForm((f) => ({ ...f, dateFormat: fmt }))}
                      className="h-4 w-4 border-input"
                    />
                    <span className="text-sm">{fmt}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Number Format</p>
              <div className="space-y-2">
                {['1,234.56 (comma thousands)', '1.234,56 (dot thousands)', '1 234.56 (space thousands)'].map((fmt) => (
                  <label key={fmt} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="numberFormat"
                      checked={form.numberFormat === fmt}
                      onChange={() => setForm((f) => ({ ...f, numberFormat: fmt }))}
                      className="h-4 w-4 border-input"
                    />
                    <span className="text-sm">{fmt}</span>
                  </label>
                ))}
              </div>
            </div>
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
