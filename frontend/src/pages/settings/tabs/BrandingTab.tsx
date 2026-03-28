import { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { tenantApi } from '@/api/tenant.api'
import { queryKeys } from '@/lib/query-keys'
import { Pencil, X, Palette } from 'lucide-react'
import type { Tenant } from '@/types/tenant.types'

const BRAND_COLORS = [
  { color: '#18181b', label: 'Default' },
  { color: '#1A4FBB', label: 'Blue' },
  { color: '#059669', label: 'Green' },
  { color: '#7c3aed', label: 'Purple' },
  { color: '#dc2626', label: 'Red' },
  { color: '#d97706', label: 'Amber' },
  { color: '#0891b2', label: 'Teal' },
  { color: '#be185d', label: 'Pink' },
]

export function BrandingTab({ tenant }: { tenant: Tenant }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: tenant.name ?? '',
    tagline: tenant.tagline ?? '',
    brandColor: tenant.brandColor ?? '#18181b',
    logoUrl: tenant.logoUrl ?? '',
  })

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Portfolio name is required')
      return
    }
    setSaving(true)
    try {
      await tenantApi.update({
        name: form.name.trim(),
        tagline: form.tagline.trim() || undefined,
        brandColor: form.brandColor,
        logoUrl: form.logoUrl || undefined,
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.tenant.current })
      toast.success('Settings updated')
      setEditing(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm({
      name: tenant.name ?? '',
      tagline: tenant.tagline ?? '',
      brandColor: tenant.brandColor ?? '#18181b',
      logoUrl: tenant.logoUrl ?? '',
    })
    setEditing(false)
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Palette className="h-4 w-4 text-muted-foreground" /> Brand & Identity
        </div>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Edit">
            <Pencil className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={handleCancel} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title="Cancel">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <p className="mb-6 text-sm text-muted-foreground">
        Customise your portfolio name, tagline, and the look of emails and documents.
      </p>

      {!editing ? (
        <>
          <h3 className="text-sm font-semibold">Portfolio Name</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">The name that appears across your dashboard, reports, and shared documents.</p>
          <hr className="mb-3 border-border" />
          <p className="text-sm font-medium">{tenant.name}</p>

          <h3 className="mt-6 text-sm font-semibold">Tagline</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">A short description or motto shown alongside your portfolio name — helps collaborators understand the purpose at a glance.</p>
          <hr className="mb-3 border-border" />
          <p className="text-sm text-muted-foreground">{tenant.tagline || 'No tagline set'}</p>

          <h3 className="mt-6 text-sm font-semibold">Brand Colour</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">Applied to email headers, exported documents, and loan agreement templates sent to your lenders.</p>
          <hr className="mb-3 border-border" />
          <div className="flex items-center gap-3">
            <div
              className="h-8 w-8 rounded-md border"
              style={{ backgroundColor: tenant.brandColor ?? '#18181b' }}
            />
            <span className="text-sm font-medium font-mono">{tenant.brandColor ?? '#18181b'}</span>
          </div>

          <h3 className="mt-6 text-sm font-semibold">Logo</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">Displayed in email headers and exported documents. A clear, recognisable logo builds trust with your lenders.</p>
          <hr className="mb-3 border-border" />
          {tenant.logoUrl ? (
            <div className="flex items-center gap-4">
              <img src={tenant.logoUrl} alt="Logo" style={{ maxHeight: 40, maxWidth: 200 }} />
              <span className="text-xs text-muted-foreground truncate max-w-xs">{tenant.logoUrl}</span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No logo configured</p>
          )}

          <h3 className="mt-6 text-sm font-semibold">Email Preview</h3>
          <p className="mt-1 mb-2 text-xs text-muted-foreground">A preview of how your brand colour and logo will appear in emails sent from this portfolio.</p>
          <hr className="mb-3 border-border" />
          <div className="overflow-hidden rounded-md border" style={{ maxWidth: 400 }}>
            <div style={{ backgroundColor: tenant.brandColor ?? '#18181b', padding: '12px 20px' }}>
              {tenant.logoUrl && <img src={tenant.logoUrl} alt="" style={{ maxHeight: 28, marginBottom: 6 }} />}
              <p className="text-sm font-semibold text-white">Sample Email Subject</p>
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              This is how the header of your emails will look.
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div>
            <label className="mb-1 block text-sm font-medium">Portfolio Name</label>
            <p className="mb-2 text-xs text-muted-foreground">The name that appears across your dashboard, reports, and shared documents.</p>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="My Portfolio"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Tagline <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <p className="mb-2 text-xs text-muted-foreground">A short description or motto — helps collaborators understand the purpose at a glance.</p>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
              placeholder="e.g. Empowering smart repayment"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Brand Colour</label>
            <p className="mb-2 text-xs text-muted-foreground">Applied to email headers, exported documents, and loan agreement templates.</p>
            <div className="flex items-center gap-2 flex-wrap">
              {BRAND_COLORS.map((bc) => (
                <button
                  key={bc.color}
                  type="button"
                  title={bc.label}
                  onClick={() => setForm((f) => ({ ...f, brandColor: bc.color }))}
                  className="h-9 w-9 rounded-md border-2 transition-all"
                  style={{
                    backgroundColor: bc.color,
                    borderColor: form.brandColor === bc.color ? 'var(--primary)' : 'var(--border)',
                    outline: form.brandColor === bc.color ? '2px solid var(--primary)' : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
              <input
                type="color"
                value={form.brandColor}
                onChange={(e) => setForm((f) => ({ ...f, brandColor: e.target.value }))}
                title="Pick custom colour"
                className="h-9 w-9 cursor-pointer rounded-md border-2 border-dashed border-input p-0 bg-transparent"
              />
              <span className="ml-2 text-sm font-mono text-muted-foreground">{form.brandColor}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Logo URL <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <p className="mb-2 text-xs text-muted-foreground">Displayed in email headers and exported documents. A clear, recognisable logo builds trust with your lenders. Recommended max height: 40px.</p>
            <input
              type="url"
              value={form.logoUrl}
              onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
              placeholder="https://example.com/logo.png"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {form.logoUrl && (
              <div className="mt-2 rounded-md border bg-muted/50 p-3">
                <p className="mb-1 text-xs text-muted-foreground">Preview</p>
                <img
                  src={form.logoUrl}
                  alt="Logo preview"
                  style={{ maxHeight: 40, maxWidth: 200 }}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                />
              </div>
            )}
          </div>

          <div>
            <p className="mb-1 text-sm font-medium">Email Preview</p>
            <p className="mb-2 text-xs text-muted-foreground">How your brand colour and logo will appear in emails sent from this portfolio.</p>
            <div className="overflow-hidden rounded-md border" style={{ maxWidth: 400 }}>
              <div style={{ backgroundColor: form.brandColor, padding: '12px 20px' }}>
                {form.logoUrl && <img src={form.logoUrl} alt="" style={{ maxHeight: 28, marginBottom: 6 }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />}
                <p className="text-sm font-semibold text-white">Sample Email Subject</p>
              </div>
              <div className="p-4 text-xs text-muted-foreground">
                This is how the header of your emails will look.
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
