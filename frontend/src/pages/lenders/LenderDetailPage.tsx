import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Can, usePermissions, type FieldVisibilityState } from '@/providers/PermissionProvider'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Pencil, X, Plus, Trash2, ChevronLeft, Check,
  Mail, Phone, MapPin, Building2, Smartphone, Banknote, Wallet,
  CreditCard, Bell, Shield, User, UserCircle, BadgeCheck, Hash,
} from 'lucide-react'
import { useLender, useNextOfKin, useUpdateLender, usePaymentMethods, useCreatePaymentMethod, useDeletePaymentMethod } from '@/hooks/useLenders'
import { EditNextOfKinModal } from '@/components/lenders/EditNextOfKinModal'
import {
  LENDER_CURRENCIES as CURRENCIES,
  NOTIFICATION_CHANNELS as CHANNELS,
  PAYMENT_METHODS,
  MOBILE_PROVIDERS,
} from '@/lib/constants'
import { inputClassName } from '@/lib/styles'
import { StatusBadge } from '@/components/common/StatusBadge'
import { formatDate } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { Lender, NextOfKin } from '@/types/lender.types'

const TABS = ['Overview', 'Payment Methods', 'Next of Kin'] as const
type Tab = (typeof TABS)[number]

const TAB_ICONS: Record<Tab, typeof UserCircle> = {
  'Overview': UserCircle,
  'Payment Methods': CreditCard,
  'Next of Kin': Shield,
}

const methodIcons: Record<string, typeof Building2> = {
  BANK_TRANSFER: Building2,
  MOBILE_MONEY: Smartphone,
  CASH: Banknote,
  OTHER: Wallet,
}

/* ─── Shared helpers ─── */

function Field({ label, value, icon: Icon }: { label: string; value?: string | null; icon?: typeof Mail }) {
  return (
    <div className="flex items-start gap-3">
      {Icon && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted mt-0.5">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      )}
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm font-medium truncate">{value || '-'}</dd>
      </div>
    </div>
  )
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
    >
      <Pencil className="h-3 w-3" />
      Edit
    </button>
  )
}

function CancelButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
    >
      <X className="h-3 w-3" />
      Cancel
    </button>
  )
}

/** Masks a value based on its type — email: j***@example.com, phone: ****5678, generic: first + dots */
function maskValue(value: string | null | undefined, type: 'email' | 'phone' | 'generic' = 'generic'): string {
  if (!value) return '—'
  if (type === 'email') {
    const [local, domain] = value.split('@')
    if (!domain) return '•••@•••'
    return `${local[0]}${'•'.repeat(Math.min(local.length - 1, 4))}@${domain}`
  }
  if (type === 'phone') {
    return '•'.repeat(Math.max(value.length - 4, 3)) + value.slice(-4)
  }
  if (value.length <= 3) return '•••'
  return value.slice(0, 2) + '•'.repeat(Math.min(value.length - 2, 6))
}

/** Returns the display value for a field based on visibility state */
function fieldValue(value: string | null | undefined, vis: FieldVisibilityState, maskType: 'email' | 'phone' | 'generic' = 'generic'): string | null {
  if (vis === 'hidden') return null
  if (vis === 'masked') return maskValue(value, maskType)
  return value || null
}

function LenderProfileHeader({ lender, getVis }: { lender: any; getVis: (entity: string, key: string) => FieldVisibilityState }) {
  const firstVis = getVis('lenders', 'firstName')
  const surnameVis = getVis('lenders', 'surname')
  const emailVis = getVis('lenders', 'email')
  const phoneVis = getVis('lenders', 'phone')
  const idVis = getVis('lenders', 'idNumber')

  const nameVisible = firstVis !== 'hidden' || surnameVis !== 'hidden'
  const displayFirst = firstVis === 'visible' ? (lender.firstName ?? '') : firstVis === 'masked' ? maskValue(lender.firstName, 'generic') : ''
  const displaySurname = surnameVis === 'visible' ? (lender.surname ?? '') : surnameVis === 'masked' ? maskValue(lender.surname, 'generic') : ''
  const displayName = nameVisible
    ? `${displayFirst} ${displaySurname}`.trim() || 'Unnamed'
    : lender.lenderCode || 'Lender'
  const avatarText = nameVisible && (lender.firstName || lender.surname)
    ? `${firstVis !== 'hidden' ? lender.firstName?.charAt(0) ?? '' : ''}${surnameVis !== 'hidden' ? lender.surname?.charAt(0) ?? '' : ''}`
    : lender.lenderCode?.slice(0, 2)?.toUpperCase() ?? '??'

  const displayEmail = fieldValue(lender.email, emailVis, 'email')
  const displayPhone = fieldValue(lender.phone, phoneVis, 'phone')
  const displayId = fieldValue(lender.nationalId, idVis, 'generic')

  return (
    <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-6">
      <div className="flex items-start gap-5">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary text-xl font-bold">
          {avatarText}
        </div>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{displayName}</h1>
            <StatusBadge status={lender.status} variant="investor" />
            {!nameVisible && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Name hidden</span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="font-mono">{lender.lenderCode}</span>
            {displayId && (
              <>
                <span className="text-border">|</span>
                <span className={idVis === 'masked' ? 'font-mono' : ''}>ID: {displayId}</span>
              </>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {displayEmail && (
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {emailVis === 'visible' ? (
                  <a href={`mailto:${lender.email}`} className="text-primary hover:underline">{displayEmail}</a>
                ) : (
                  <span className="font-mono text-muted-foreground">{displayEmail}</span>
                )}
              </div>
            )}
            {displayPhone && (
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {phoneVis === 'visible' ? (
                  <a href={`tel:${lender.phone}`} className="text-primary hover:underline">{displayPhone}</a>
                ) : (
                  <span className="font-mono text-muted-foreground">{displayPhone}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SaveButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
    >
      {loading ? 'Saving...' : 'Save'}
    </button>
  )
}

function CheckboxGroup({
  options,
  selected,
  onChange,
  error,
}: {
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (values: string[]) => void
  error?: string
}) {
  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value))
    } else {
      onChange([...selected, value])
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isChecked = selected.includes(opt.value)
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                isChecked
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-input text-muted-foreground hover:bg-muted'
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded border text-xs ${
                  isChecked
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input'
                }`}
              >
                {isChecked && <Check className="h-3 w-3" />}
              </span>
              {opt.label}
            </button>
          )
        })}
      </div>
      {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  )
}

function buildUpdatePayload(lender: Lender, overrides: Record<string, unknown>) {
  return {
    email: (overrides.email as string) ?? lender.email,
    phone: (overrides.phone as string) ?? lender.phone,
    physicalAddress: (overrides.physicalAddress as string) ?? lender.physicalAddress ?? '',
    preferredCurrencies: (overrides.preferredCurrencies as string[]) ?? lender.preferredCurrencies ?? [],
    preferredChannels: (overrides.preferredChannels as string[]) ?? lender.preferredChannels ?? [],
    taxId: (overrides.taxId as string) ?? lender.taxId ?? '',
  }
}

/* ─── Loading Skeleton ─── */

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-8">
          <div className="flex items-start gap-5">
            <div className="h-16 w-16 rounded-full bg-muted animate-pulse" />
            <div className="space-y-2 flex-1">
              <div className="h-6 w-48 rounded bg-muted animate-pulse" />
              <div className="h-4 w-32 rounded bg-muted animate-pulse" />
              <div className="flex gap-2 mt-3">
                <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
                <div className="h-5 w-20 rounded-full bg-muted animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="rounded-lg border bg-card p-6">
        <div className="space-y-4">
          <div className="h-5 w-32 rounded bg-muted animate-pulse" />
          <div className="grid grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-20 rounded bg-muted animate-pulse" />
                <div className="h-4 w-28 rounded bg-muted animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Tab: Overview (Personal + Contact + Preferences) ─── */

const contactSchema = z.object({
  email: z.string().email('Invalid email'),
  phone: z.string().min(1, 'Phone is required'),
  physicalAddress: z.string().optional(),
})

const preferencesSchema = z.object({
  preferredCurrencies: z.array(z.string()).min(1, 'Select at least one currency'),
  preferredChannels: z.array(z.string()).min(1, 'Select at least one channel'),
})

function OverviewTab({ lender }: { lender: Lender }) {
  const { isFieldVisible, canSeeField, getFieldVisibility } = usePermissions()
  const [editingContact, setEditingContact] = useState(false)
  const [editingPrefs, setEditingPrefs] = useState(false)
  const updateContact = useUpdateLender(lender.id)
  const updatePrefs = useUpdateLender(lender.id)

  const contactForm = useForm({
    resolver: zodResolver(contactSchema),
    values: { email: lender.email, phone: lender.phone, physicalAddress: lender.physicalAddress ?? '' },
  })

  const prefsForm = useForm({
    resolver: zodResolver(preferencesSchema),
    values: {
      preferredCurrencies: lender.preferredCurrencies ?? [],
      preferredChannels: lender.preferredChannels ?? [],
    },
  })

  const selectedCurrencies = prefsForm.watch('preferredCurrencies') ?? []
  const selectedChannels = prefsForm.watch('preferredChannels') ?? []

  const onContactSubmit = (data: z.infer<typeof contactSchema>) => {
    updateContact.mutate(buildUpdatePayload(lender, data), { onSuccess: () => setEditingContact(false) })
  }

  const onPrefsSubmit = (data: z.infer<typeof preferencesSchema>) => {
    updatePrefs.mutate(buildUpdatePayload(lender, data), { onSuccess: () => setEditingPrefs(false) })
  }

  return (
    <div className="space-y-6">
      {/* Identity (read-only) */}
      <div className="rounded-lg border p-5">
        <div className="mb-4 flex items-center gap-2">
          <BadgeCheck className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold">Identity</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Lender Code" value={lender.lenderCode} icon={Hash} />
          {isFieldVisible('lenders', 'firstName') && <Field label="First Name" value={lender.firstName} icon={User} />}
          {isFieldVisible('lenders', 'surname') && <Field label="Surname" value={lender.surname} icon={User} />}
          {isFieldVisible('lenders', 'idNumber') && <Field label="National ID" value={lender.nationalId} icon={BadgeCheck} />}
        </div>
      </div>

      {/* Contact (editable) */}
      <div className="rounded-lg border p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Contact Information</h3>
          </div>
          {editingContact ? <CancelButton onClick={() => setEditingContact(false)} /> : canSeeField('lenders', 'standard') && <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditingContact(true)} /></Can>}
        </div>

        {editingContact ? (
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Email <span className="text-destructive">*</span></label>
                <input type="email" {...contactForm.register('email')} className={inputClassName} />
                {contactForm.formState.errors.email && <p className="text-sm text-destructive">{contactForm.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Phone <span className="text-destructive">*</span></label>
                <input type="tel" {...contactForm.register('phone')} className={inputClassName} />
                {contactForm.formState.errors.phone && <p className="text-sm text-destructive">{contactForm.formState.errors.phone.message}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Physical Address</label>
              <input type="text" {...contactForm.register('physicalAddress')} className={inputClassName} />
            </div>
            <div className="flex justify-end gap-3 border-t pt-4">
              <button type="button" onClick={() => setEditingContact(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
              <SaveButton onClick={contactForm.handleSubmit(onContactSubmit)} loading={updateContact.isPending} />
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {getFieldVisibility('lenders', 'email') !== 'hidden' && <Field label="Email" value={fieldValue(lender.email, getFieldVisibility('lenders', 'email'), 'email') ?? undefined} icon={Mail} />}
            {getFieldVisibility('lenders', 'phone') !== 'hidden' && <Field label="Phone" value={fieldValue(lender.phone, getFieldVisibility('lenders', 'phone'), 'phone') ?? undefined} icon={Phone} />}
            {getFieldVisibility('lenders', 'address') !== 'hidden' && <Field label="Physical Address" value={fieldValue(lender.physicalAddress, getFieldVisibility('lenders', 'address'), 'generic') ?? undefined} icon={MapPin} />}
          </div>
        )}
      </div>

      {/* Preferences (editable) */}
      <div className="rounded-lg border p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Preferences</h3>
          </div>
          {editingPrefs ? <CancelButton onClick={() => setEditingPrefs(false)} /> : <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditingPrefs(true)} /></Can>}
        </div>

        {editingPrefs ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium">Loan Currencies <span className="text-destructive">*</span></label>
              <p className="text-xs text-muted-foreground">Currencies this lender can provide loans in.</p>
              <CheckboxGroup
                options={CURRENCIES}
                selected={selectedCurrencies}
                onChange={(vals) => prefsForm.setValue('preferredCurrencies', vals, { shouldValidate: true })}
                error={prefsForm.formState.errors.preferredCurrencies?.message}
              />
            </div>
            <div className="space-y-2 border-t pt-4">
              <label className="text-sm font-medium">Notification Channels <span className="text-destructive">*</span></label>
              <p className="text-xs text-muted-foreground">How this lender prefers to receive communications.</p>
              <CheckboxGroup
                options={CHANNELS}
                selected={selectedChannels}
                onChange={(vals) => prefsForm.setValue('preferredChannels', vals, { shouldValidate: true })}
                error={prefsForm.formState.errors.preferredChannels?.message}
              />
            </div>
            <div className="flex justify-end gap-3 border-t pt-4">
              <button type="button" onClick={() => setEditingPrefs(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
              <SaveButton onClick={prefsForm.handleSubmit(onPrefsSubmit)} loading={updatePrefs.isPending} />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs text-muted-foreground">Loan Currencies</h4>
              <div className="flex flex-wrap gap-1.5">
                {isFieldVisible('lenders', 'preferredCurrencies') && (
                  lender.preferredCurrencies?.length > 0 ? (
                    lender.preferredCurrencies.map((c) => (
                      <span key={c} className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{c}</span>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">None configured</span>
                  )
                )}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs text-muted-foreground">Notification Channels</h4>
              <div className="flex flex-wrap gap-1.5">
                {isFieldVisible('lenders', 'preferredChannels') && (
                  lender.preferredChannels?.length > 0 ? (
                    lender.preferredChannels.map((ch) => (
                      <span key={ch} className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-white">{ch}</span>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">None configured</span>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tax ID */}
      {lender.taxId && (
        <div className="rounded-lg border p-5">
          <div className="mb-4 flex items-center gap-2">
            <Hash className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Tax Information</h3>
          </div>
          <Field label="Tax ID / KRA PIN" value={lender.taxId} icon={Hash} />
        </div>
      )}
    </div>
  )
}

/* ─── Tab: Payment Methods ─── */

const addMethodSchema = z.object({
  method: z.string().min(1),
  label: z.string().min(1, 'Label is required'),
  accountName: z.string().optional(),
  accountNumber: z.string().optional(),
  bankName: z.string().optional(),
  branchCode: z.string().optional(),
  mobileProvider: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  isDefault: z.boolean().default(false),
})

function PaymentMethodsTab({ lender }: { lender: Lender }) {
  const [adding, setAdding] = useState(false)
  const { data: methodsData, isLoading } = usePaymentMethods(lender.id)
  const createMethod = useCreatePaymentMethod(lender.id)
  const deleteMethod = useDeletePaymentMethod(lender.id)
  const methods = methodsData?.data ?? []

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({
    resolver: zodResolver(addMethodSchema),
    defaultValues: { method: 'BANK_TRANSFER', label: '', accountName: '', accountNumber: '', bankName: '', branchCode: '', mobileProvider: '', currency: 'KES', isDefault: false },
  })

  const selectedMethod = watch('method')

  const onSubmit = (data: z.infer<typeof addMethodSchema>) => {
    createMethod.mutate(data, {
      onSuccess: () => { setAdding(false); reset() },
    })
  }

  const methodLabel = (val: string) => PAYMENT_METHODS.find((m) => m.value === val)?.label ?? val

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Payment Methods</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Manage how this lender receives payments</p>
        </div>
        {adding ? (
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
          >
            <X className="h-3 w-3" /> Cancel
          </button>
        ) : (
          <Can entity="lenders" action="Edit">
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-3 w-3" /> Add Method
            </button>
          </Can>
        )}
      </div>

      {/* Add form */}
      {adding && (
        <form onSubmit={(e) => e.preventDefault()} className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
          <p className="text-xs font-medium text-primary mb-2">New Payment Method</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Type</label>
              <select {...register('method')} className={inputClassName}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Label <span className="text-destructive">*</span></label>
              <input type="text" {...register('label')} className={inputClassName} placeholder="e.g. KCB Current Account" />
              {errors.label && <p className="text-xs text-destructive">{errors.label.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Currency <span className="text-destructive">*</span></label>
              <select {...register('currency')} className={inputClassName}>
                {CURRENCIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {selectedMethod === 'BANK_TRANSFER' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Bank Name</label>
                <input type="text" {...register('bankName')} className={inputClassName} placeholder="Bank name" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Account Number</label>
                <input type="text" {...register('accountNumber')} className={inputClassName} placeholder="Account number" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Branch Code</label>
                <input type="text" {...register('branchCode')} className={inputClassName} placeholder="Branch code" />
              </div>
            </div>
          )}

          {selectedMethod === 'MOBILE_MONEY' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Provider</label>
                <select {...register('mobileProvider')} className={inputClassName}>
                  <option value="">Select provider...</option>
                  {MOBILE_PROVIDERS.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Phone Number</label>
                <input type="text" {...register('accountNumber')} className={inputClassName} placeholder="+254700000000" />
              </div>
            </div>
          )}

          {(selectedMethod === 'BANK_TRANSFER' || selectedMethod === 'MOBILE_MONEY') && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Account Name</label>
              <input type="text" {...register('accountName')} className={inputClassName} placeholder="Account holder name" />
            </div>
          )}

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" {...register('isDefault')} className="rounded border-input" />
              Set as default
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t border-primary/10 pt-3">
            <button type="button" onClick={() => { setAdding(false); reset() }} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <SaveButton onClick={handleSubmit(onSubmit)} loading={createMethod.isPending} />
          </div>
        </form>
      )}

      {/* Methods list */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : methods.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <CreditCard className="h-5 w-5 text-muted-foreground/60" />
          </div>
          <p className="mt-3 text-sm font-medium">No payment methods</p>
          <p className="mt-1 text-xs text-muted-foreground">Add a payment method to get started</p>
          {!adding && (
            <Can entity="lenders" action="Edit">
              <button
                onClick={() => setAdding(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3 w-3" />
                Add Method
              </button>
            </Can>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {methods.map((pm) => {
            const Icon = methodIcons[pm.method] ?? Wallet
            return (
              <div
                key={pm.id}
                className={cn(
                  'group rounded-lg border p-4 transition-colors',
                  pm.isDefault ? 'border-primary/30 bg-primary/5' : 'hover:bg-muted/30'
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Icon className="h-4.5 w-4.5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate">{pm.label}</span>
                        {pm.isDefault && (
                          <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{methodLabel(pm.method)}</span>
                        {pm.currency && (
                          <>
                            <span className="text-border">·</span>
                            <span>{pm.currency}</span>
                          </>
                        )}
                      </div>
                      {(pm.bankName || pm.mobileProvider || pm.accountNumber) && (
                        <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                          {pm.bankName && <p>{pm.bankName}{pm.branchCode ? ` (${pm.branchCode})` : ''}</p>}
                          {pm.mobileProvider && <p>{pm.mobileProvider}</p>}
                          {pm.accountNumber && (
                            <p className="font-mono">····{pm.accountNumber.slice(-4)}</p>
                          )}
                          {pm.accountName && <p>{pm.accountName}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                  <Can entity="lenders" action="Edit">
                    <button
                      onClick={() => deleteMethod.mutate(pm.id)}
                      disabled={deleteMethod.isPending}
                      className="rounded-md p-1.5 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-red-600 hover:bg-red-50 transition-all"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </Can>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ─── Tab: Next of Kin ─── */

function NextOfKinTab({ lenderId, nextOfKin, loading }: { lenderId: string; nextOfKin: NextOfKin | null; loading: boolean }) {
  const [editOpen, setEditOpen] = useState(false)

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-5 w-32 rounded bg-muted animate-pulse" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-20 rounded bg-muted animate-pulse" />
              <div className="h-4 w-28 rounded bg-muted animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Next of Kin</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Emergency contact and beneficiary information</p>
        </div>
        {nextOfKin && <Can entity="lenders" action="Edit"><EditButton onClick={() => setEditOpen(true)} /></Can>}
      </div>

      {nextOfKin ? (
        <div className="rounded-lg border p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
              <User className="h-5 w-5 text-muted-foreground" />
            </div>
            <div className="flex-1 space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold">{nextOfKin.fullName}</h4>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {nextOfKin.relationship}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  <a href={`tel:${nextOfKin.phone}`} className="text-primary hover:underline">{nextOfKin.phone}</a>
                </div>
                {nextOfKin.email && (
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    <a href={`mailto:${nextOfKin.email}`} className="text-primary hover:underline truncate">{nextOfKin.email}</a>
                  </div>
                )}
                {nextOfKin.physicalAddress && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span>{nextOfKin.physicalAddress}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Shield className="h-5 w-5 text-muted-foreground/60" />
          </div>
          <p className="mt-3 text-sm font-medium">No next of kin on file</p>
          <p className="mt-1 text-xs text-muted-foreground">Add emergency contact and beneficiary information</p>
          <Can entity="lenders" action="Edit">
            <button
              onClick={() => setEditOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-3 w-3" />
              Add Next of Kin
            </button>
          </Can>
        </div>
      )}

      <EditNextOfKinModal
        lenderId={lenderId}
        nextOfKin={nextOfKin}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />
    </div>
  )
}

/* ─── Page ─── */

export default function LenderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: lenderData, isLoading: lenderLoading } = useLender(id!)
  const { data: nokData, isLoading: nokLoading } = useNextOfKin(id!)
  const { data: methodsData } = usePaymentMethods(id!)
  const [activeTab, setActiveTab] = useState<Tab>('Overview')
  const { isFieldVisible, canSeeField, getFieldVisibility } = usePermissions()

  const lender = lenderData?.data
  const nextOfKin = nokData?.data ?? null
  const methodsCount = methodsData?.data?.length ?? 0

  if (lenderLoading) {
    return (
      <div className="space-y-6">
        <Link to="/lenders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="h-4 w-4" />
          Back to lenders
        </Link>
        <DetailSkeleton />
      </div>
    )
  }

  if (!lender) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <User className="h-7 w-7 text-muted-foreground/60" />
        </div>
        <p className="mt-4 text-lg font-medium">Lender not found</p>
        <p className="mt-1 text-sm text-muted-foreground">This lender may have been removed or doesn't exist</p>
        <Link
          to="/lenders"
          className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to lenders
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/lenders"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to lenders
      </Link>

      {/* Profile Header Card */}
      <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
        <LenderProfileHeader lender={lender} getVis={getFieldVisibility} />

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-2 divide-x border-t sm:grid-cols-4">
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Currencies</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {isFieldVisible('lenders', 'preferredCurrencies') ? (
                lender.preferredCurrencies?.length > 0 ? (
                  lender.preferredCurrencies.map((c) => (
                    <span key={c} className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">{c}</span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">-</span>
                )
              ) : null}
            </div>
          </div>
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Payment Methods</p>
            <p className="mt-1 text-lg font-semibold">{methodsCount}</p>
          </div>
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Notifications</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {isFieldVisible('lenders', 'preferredChannels') ? (
                lender.preferredChannels?.length > 0 ? (
                  lender.preferredChannels.map((ch) => (
                    <span key={ch} className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-white">{ch}</span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">-</span>
                )
              ) : null}
            </div>
          </div>
          <div className="px-6 py-3">
            <p className="text-xs text-muted-foreground">Joined</p>
            <p className="mt-1 text-sm font-medium">{formatDate(lender.createdAt)}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => {
          const Icon = TAB_ICONS[tab]
          return (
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
              <Icon className="h-4 w-4" />
              {tab}
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      <div className="rounded-lg border bg-card p-6 shadow-sm">
        {activeTab === 'Overview' && <OverviewTab lender={lender} />}
        {activeTab === 'Payment Methods' && (
          canSeeField('lenders', 'full')
            ? <PaymentMethodsTab lender={lender} />
            : <div className="text-center py-10 text-muted-foreground">You do not have permission to view payment method details</div>
        )}
        {activeTab === 'Next of Kin' && (
          canSeeField('lenders', 'full')
            ? <NextOfKinTab lenderId={lender.id} nextOfKin={nextOfKin} loading={nokLoading} />
            : <div className="text-center py-10 text-muted-foreground">You do not have permission to view next of kin details</div>
        )}
      </div>
    </div>
  )
}
