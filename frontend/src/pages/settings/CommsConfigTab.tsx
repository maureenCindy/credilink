import { useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import {
  useEmailConfig, useSaveEmailConfig, useTestEmailConfig, useDeleteEmailConfig,
  useSmsConfig, useSaveSmsConfig, useTestSmsConfig, useDeleteSmsConfig,
} from '@/hooks/useCommsConfig'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Mail, MessageSquare, CheckCircle2, XCircle, Send, Trash2, Eye, EyeOff } from 'lucide-react'
import type { SaveEmailConfigRequest, SaveSmsConfigRequest } from '@/types/comms.types'

export default function CommsConfigTab() {
  return (
    <div className="space-y-6">
      <EmailConfigSection />
      <SmsConfigSection />
    </div>
  )
}

/* ─── Email Configuration ─── */

function EmailConfigSection() {
  const { data: config, isLoading } = useEmailConfig()
  const saveConfig = useSaveEmailConfig()
  const testConfig = useTestEmailConfig()
  const deleteConfig = useDeleteEmailConfig()

  const [editing, setEditing] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [provider, setProvider] = useState<'SMTP' | 'RESEND'>('SMTP')
  const [form, setForm] = useState<SaveEmailConfigRequest>({
    provider: 'SMTP',
    smtpHost: '',
    smtpPort: 587,
    smtpUsername: '',
    smtpPassword: '',
    resendApiKey: '',
    resendFromAddress: '',
    resendFromName: '',
    fromAddress: '',
    fromName: '',
    enabled: true,
  })

  const startEdit = () => {
    const p = (config?.provider === 'RESEND' ? 'RESEND' : 'SMTP') as 'SMTP' | 'RESEND'
    setProvider(p)
    setForm({
      provider: p,
      smtpHost: config?.smtpHost ?? '',
      smtpPort: config?.smtpPort ?? 587,
      smtpUsername: config?.smtpUsername ?? '',
      smtpPassword: '',
      resendApiKey: '',
      resendFromAddress: config?.resendFromAddress ?? '',
      resendFromName: config?.resendFromName ?? '',
      fromAddress: config?.fromAddress ?? '',
      fromName: config?.fromName ?? '',
      enabled: config?.enabled ?? true,
    })
    setEditing(true)
  }

  const handleProviderChange = (p: 'SMTP' | 'RESEND') => {
    setProvider(p)
    setForm({ ...form, provider: p })
  }

  const handleSave = () => {
    if (provider === 'SMTP' && (!form.smtpHost || !form.smtpUsername)) {
      toast.error('SMTP host and username are required')
      return
    }
    if (provider === 'RESEND' && !form.resendApiKey && !config) {
      toast.error('Resend API key is required')
      return
    }
    saveConfig.mutate(form, {
      onSuccess: () => {
        toast.success('Email configuration saved')
        setEditing(false)
      },
      onError: () => toast.error('Failed to save email configuration'),
    })
  }

  const handleTest = () => {
    testConfig.mutate(undefined, {
      onSuccess: (res) => {
        if (res.data.data) {
          toast.success('Test email sent — check your inbox')
        } else {
          toast.error('Email test failed — check your settings')
        }
      },
      onError: () => toast.error('Email test failed'),
    })
  }

  const handleDelete = () => {
    deleteConfig.mutate(undefined, {
      onSuccess: () => toast.success('Email configuration removed'),
      onError: () => toast.error('Failed to remove configuration'),
    })
  }

  if (isLoading) {
    return <SectionShell icon={Mail} title="Email Configuration"><LoadingSpinner /></SectionShell>
  }

  return (
    <SectionShell
      icon={Mail}
      title="Email Configuration"
      badge={config ? (
        <span className={cn(
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium',
          config.verified
            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
        )}>
          {config.verified ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
          {config.verified ? 'Verified' : 'Not verified'}
        </span>
      ) : null}
    >
      <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300">
        By default, emails are sent using the platform's email service. Configure your own <strong>SMTP</strong> or <strong>Resend</strong> provider below to send from your own domain.
      </div>

      {!editing ? (
        <>
          {config ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldDisplay label="Provider" value={config.provider} />
                {config.provider === 'SMTP' ? (
                  <>
                    <FieldDisplay label="SMTP Host" value={config.smtpHost ?? '—'} />
                    <FieldDisplay label="Port" value={String(config.smtpPort ?? '—')} />
                    <FieldDisplay label="Username" value={config.smtpUsername ?? '—'} />
                  </>
                ) : (
                  <>
                    <FieldDisplay label="From Address" value={config.resendFromAddress ?? config.fromAddress ?? '—'} />
                    <FieldDisplay label="From Name" value={config.resendFromName ?? config.fromName ?? '—'} />
                  </>
                )}
                <FieldDisplay label="Status" value={config.enabled ? 'Enabled' : 'Disabled'} />
              </div>
              <div className="flex gap-3">
                <button onClick={startEdit} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  Edit
                </button>
                <button
                  onClick={handleTest}
                  disabled={testConfig.isPending}
                  className="inline-flex items-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {testConfig.isPending ? 'Sending...' : 'Send Test Email'}
                </button>
                <button
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                No email provider configured. Choose a provider to send emails from your own domain:
              </p>
              <div className="flex gap-3">
                <button onClick={() => { startEdit(); handleProviderChange('RESEND') }} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  <Mail className="h-4 w-4" />
                  Set up Resend
                </button>
                <button onClick={() => { startEdit(); handleProviderChange('SMTP') }} className="inline-flex items-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
                  <Mail className="h-4 w-4" />
                  Set up SMTP
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                <strong>Resend</strong> is recommended — simple API-based delivery with no port restrictions.{' '}
                <a href="https://resend.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">Learn more</a>
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {/* Provider Toggle */}
          <div>
            <label className="mb-2 block text-sm font-medium">Email Provider</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleProviderChange('SMTP')}
                className={cn(
                  'rounded-md border px-4 py-2 text-sm font-medium transition-colors',
                  provider === 'SMTP'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-input hover:bg-accent'
                )}
              >
                SMTP
              </button>
              <button
                type="button"
                onClick={() => handleProviderChange('RESEND')}
                className={cn(
                  'rounded-md border px-4 py-2 text-sm font-medium transition-colors',
                  provider === 'RESEND'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-input hover:bg-accent'
                )}
              >
                Resend
              </button>
            </div>
          </div>

          {provider === 'SMTP' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="SMTP Host *" value={form.smtpHost ?? ''} onChange={(v) => setForm({ ...form, smtpHost: v })} placeholder="smtp.gmail.com" />
              <FormField label="Port" value={String(form.smtpPort ?? '')} onChange={(v) => setForm({ ...form, smtpPort: parseInt(v) || 587 })} placeholder="587" />
              <FormField label="Username *" value={form.smtpUsername ?? ''} onChange={(v) => setForm({ ...form, smtpUsername: v })} placeholder="you@example.com" />
              <div>
                <label className="mb-1 block text-sm text-muted-foreground">Password *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.smtpPassword ?? ''}
                    onChange={(e) => setForm({ ...form, smtpPassword: e.target.value })}
                    placeholder="App password or SMTP password"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <FormField label="From Address" value={form.fromAddress ?? ''} onChange={(v) => setForm({ ...form, fromAddress: v })} placeholder="noreply@yourdomain.com" />
              <FormField label="From Name" value={form.fromName ?? ''} onChange={(v) => setForm({ ...form, fromName: v })} placeholder="Your Company" />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm text-muted-foreground">API Key *</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.resendApiKey ?? ''}
                    onChange={(e) => setForm({ ...form, resendApiKey: e.target.value })}
                    placeholder={config?.provider === 'RESEND' ? '••••••••  (leave blank to keep current)' : 're_xxxxxxxxxx'}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pr-10 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <FormField label="From Address" value={form.resendFromAddress ?? ''} onChange={(v) => setForm({ ...form, resendFromAddress: v })} placeholder="noreply@yourdomain.com" />
              <FormField label="From Name" value={form.resendFromName ?? ''} onChange={(v) => setForm({ ...form, resendFromName: v })} placeholder="Your Company" />
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">
                  Get your API key from <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">resend.com/api-keys</a>.
                  Your sending domain must be verified in Resend.
                </p>
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="rounded border-input" />
            Enable this email configuration
          </label>
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saveConfig.isPending}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saveConfig.isPending ? 'Saving...' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
          </div>
        </div>
      )}
    </SectionShell>
  )
}

/* ─── SMS Configuration ─── */

function SmsConfigSection() {
  const { data: config, isLoading } = useSmsConfig()
  const saveConfig = useSaveSmsConfig()
  const testConfig = useTestSmsConfig()
  const deleteConfig = useDeleteSmsConfig()

  const [editing, setEditing] = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [form, setForm] = useState<SaveSmsConfigRequest>({
    webhookUrl: '',
    httpMethod: 'POST',
    headers: '',
    bodyTemplate: '',
    fromName: '',
    enabled: true,
  })

  const startEdit = () => {
    setForm({
      webhookUrl: config?.webhookUrl ?? '',
      httpMethod: config?.httpMethod ?? 'POST',
      headers: config?.headers ?? '',
      bodyTemplate: config?.bodyTemplate ?? '',
      fromName: config?.fromName ?? '',
      enabled: config?.enabled ?? true,
    })
    setEditing(true)
  }

  const handleSave = () => {
    if (!form.webhookUrl) {
      toast.error('Webhook URL is required')
      return
    }
    saveConfig.mutate(form, {
      onSuccess: () => {
        toast.success('SMS configuration saved')
        setEditing(false)
      },
      onError: () => toast.error('Failed to save SMS configuration'),
    })
  }

  const handleTest = () => {
    if (!testPhone) {
      toast.error('Enter a phone number to test')
      return
    }
    testConfig.mutate(testPhone, {
      onSuccess: (res) => {
        if (res.data.data) {
          toast.success('Test SMS sent')
        } else {
          toast.error('SMS test failed — check your webhook settings')
        }
      },
      onError: () => toast.error('SMS test failed'),
    })
  }

  const handleDelete = () => {
    deleteConfig.mutate(undefined, {
      onSuccess: () => toast.success('SMS configuration removed'),
      onError: () => toast.error('Failed to remove configuration'),
    })
  }

  if (isLoading) {
    return <SectionShell icon={MessageSquare} title="SMS Configuration"><LoadingSpinner /></SectionShell>
  }

  return (
    <SectionShell
      icon={MessageSquare}
      title="SMS Configuration"
      badge={config ? (
        <span className={cn(
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium',
          config.verified
            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
        )}>
          {config.verified ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
          {config.verified ? 'Verified' : 'Not verified'}
        </span>
      ) : null}
    >
      <p className="mb-4 text-sm text-muted-foreground">
        Configure a generic HTTP webhook to send SMS via your preferred provider.
        Use <code className="rounded bg-muted px-1 text-xs">{'{{phone}}'}</code> and <code className="rounded bg-muted px-1 text-xs">{'{{message}}'}</code> placeholders in the body template.
      </p>

      {!editing ? (
        <>
          {config ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldDisplay label="Webhook URL" value={config.webhookUrl ?? '—'} />
                <FieldDisplay label="HTTP Method" value={config.httpMethod} />
                <FieldDisplay label="From Name" value={config.fromName ?? '—'} />
                <FieldDisplay label="Status" value={config.enabled ? 'Enabled' : 'Disabled'} />
              </div>
              {config.bodyTemplate && (
                <div>
                  <p className="mb-1 text-sm text-muted-foreground">Body Template</p>
                  <pre className="rounded-md border bg-muted/50 p-3 text-xs overflow-x-auto">{config.bodyTemplate}</pre>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <button onClick={startEdit} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  Edit
                </button>
                <div className="flex items-center gap-2">
                  <input
                    type="tel"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="+263..."
                    className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <button
                    onClick={handleTest}
                    disabled={testConfig.isPending}
                    className="inline-flex items-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {testConfig.isPending ? 'Sending...' : 'Test SMS'}
                  </button>
                </div>
                <button
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 rounded-md border border-destructive/50 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button onClick={startEdit} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Configure SMS
            </button>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Webhook URL *" value={form.webhookUrl} onChange={(v) => setForm({ ...form, webhookUrl: v })} placeholder="https://api.provider.com/sms/send" />
            <div>
              <label className="mb-1 block text-sm text-muted-foreground">HTTP Method</label>
              <select
                value={form.httpMethod}
                onChange={(e) => setForm({ ...form, httpMethod: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
              </select>
            </div>
            <FormField label="From Name" value={form.fromName ?? ''} onChange={(v) => setForm({ ...form, fromName: v })} placeholder="MyCompany" />
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted-foreground">Headers (JSON)</label>
            <textarea
              value={form.headers ?? ''}
              onChange={(e) => setForm({ ...form, headers: e.target.value })}
              placeholder='{"apiKey": "your-api-key", "Accept": "application/json"}'
              rows={3}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm text-muted-foreground">Body Template (JSON with placeholders)</label>
            <textarea
              value={form.bodyTemplate ?? ''}
              onChange={(e) => setForm({ ...form, bodyTemplate: e.target.value })}
              placeholder='{"username":"myapp","to":"{{phone}}","message":"{{message}}"}'
              rows={3}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="rounded border-input" />
            Enable this SMS configuration
          </label>
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saveConfig.isPending}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saveConfig.isPending ? 'Saving...' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
              Cancel
            </button>
          </div>
        </div>
      )}
    </SectionShell>
  )
}

/* ─── Shared Components ─── */

function SectionShell({ icon: Icon, title, badge, children }: {
  icon: typeof Mail
  title: string
  badge?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center gap-3">
        <Icon className="h-5 w-5 text-muted-foreground" />
        <h2 className="text-base font-semibold">{title}</h2>
        {badge}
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

function FormField({ label, value, onChange, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string
}) {
  return (
    <div>
      <label className="mb-1 block text-sm text-muted-foreground">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  )
}
