import { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { syncAuthStoreTenant } from '../settings-utils'
import { FieldDisplay, FormField } from '../settings-components'
import { Pencil, X } from 'lucide-react'
import type { Tenant } from '@/types/tenant.types'

export function IdentityTab({ tenant }: { tenant: Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: tenant.name, slug: tenant.slug, country: tenant.country ?? '', timezone: tenant.timezone ?? '' })

  const handleSave = async () => {
    setSaving(true)
    try {
      await tenantApi.update({ name: form.name, slug: form.slug, country: form.country || undefined, timezone: form.timezone || undefined })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      syncAuthStoreTenant()
      toast.success('Identity updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({ name: tenant.name, slug: tenant.slug, country: tenant.country ?? '', timezone: tenant.timezone ?? '' })
    setEditing(false)
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex justify-end">
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit identity">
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
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldDisplay label="Name" value={tenant.name} />
          </div>
          <div className="mt-4">
            <FieldDisplay label="Tagline" value={tenant.slug} />
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-semibold">Location</h3>
            <hr className="mt-2 border-border" />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FieldDisplay label="Country" value={tenant.country ?? 'Not set'} />
            <FieldDisplay label="Timezone" value={tenant.timezone ?? 'Not set'} />
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <FormField label="Name" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />
          <FormField label="Tagline" value={form.slug} onChange={(v) => setForm((f) => ({ ...f, slug: v }))} />
          <div className="mt-2">
            <h3 className="text-sm font-semibold">Location</h3>
            <hr className="mt-2 border-border" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Country" value={form.country} onChange={(v) => setForm((f) => ({ ...f, country: v }))} />
            <FormField label="Timezone" value={form.timezone} onChange={(v) => setForm((f) => ({ ...f, timezone: v }))} />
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
