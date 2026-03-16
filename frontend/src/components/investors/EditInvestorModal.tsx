import { useState, useRef, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  X, ChevronDown, Mail, Phone, MapPin, Bell, CreditCard, Shield,
  Building2, Smartphone, Banknote, Wallet, Plus, Trash2, User,
} from 'lucide-react'
import {
  useUpdateInvestor,
  useNextOfKin,
  useUpdateNextOfKin,
  usePaymentMethods,
  useCreatePaymentMethod,
  useDeletePaymentMethod,
} from '@/hooks/useInvestors'
import { CURRENCIES, CHANNELS, PAYMENT_METHODS, MOBILE_PROVIDERS } from '@/components/investors/InvestorForm'
import type { Investor } from '@/types/investor.types'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/* ─── Shared components ─── */

function MultiSelect({
  options, selected, onChange, placeholder = 'Select...', error,
}: {
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  error?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const toggle = (value: string) => {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
  }

  const remove = (value: string, e: React.MouseEvent) => {
    e.stopPropagation()
    onChange(selected.filter((v) => v !== value))
  }

  const selectedItems = selected
    .map((v) => options.find((o) => o.value === v))
    .filter(Boolean) as { value: string; label: string }[]

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex min-h-10 w-full items-center justify-between rounded-md border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${error ? 'border-destructive' : 'border-input'}`}
      >
        <div className="flex flex-1 flex-wrap gap-1">
          {selectedItems.length === 0 ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            selectedItems.map((item) => (
              <span key={item.value} className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {item.value}
                <button type="button" onClick={(e) => remove(item.value, e)} className="rounded-full hover:bg-primary/20">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown className={`ml-2 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-popover p-1 shadow-md">
          {options.map((opt) => {
            const isSelected = selected.includes(opt.value)
            return (
              <button key={opt.value} type="button" onClick={() => toggle(opt.value)}
                className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm transition-colors ${isSelected ? 'bg-primary/10 text-foreground' : 'text-foreground hover:bg-muted'}`}
              >
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-xs ${isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}`}>
                  {isSelected && '✓'}
                </span>
                {opt.label}
              </button>
            )
          })}
        </div>
      )}
      {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
    </div>
  )
}

/* ─── Tabs ─── */

const TABS = [
  { key: 'contact', label: 'Contact', icon: Mail },
  { key: 'preferences', label: 'Preferences', icon: Bell },
  { key: 'payments', label: 'Payment Methods', icon: CreditCard },
  { key: 'nextOfKin', label: 'Next of Kin', icon: Shield },
] as const

type TabKey = (typeof TABS)[number]['key']

/* ─── Schemas ─── */

const contactSchema = z.object({
  email: z.string().email('Invalid email'),
  phone: z.string().min(1, 'Phone is required'),
  physicalAddress: z.string().optional(),
  taxId: z.string().optional(),
})

const preferencesSchema = z.object({
  preferredCurrencies: z.array(z.string()).min(1, 'Select at least one currency'),
  preferredChannels: z.array(z.string()).min(1, 'Select at least one channel'),
})

const nextOfKinSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  relationship: z.string().min(1, 'Relationship is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.union([z.string().email('Invalid email'), z.literal('')]).optional(),
  physicalAddress: z.string().optional(),
})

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

const methodIcons: Record<string, typeof Building2> = {
  BANK_TRANSFER: Building2,
  MOBILE_MONEY: Smartphone,
  CASH: Banknote,
  OTHER: Wallet,
}

/* ─── Contact Tab ─── */

function ContactTab({ investor, onClose }: { investor: Investor; onClose: () => void }) {
  const update = useUpdateInvestor(investor.id)
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      email: investor.email,
      phone: investor.phone,
      physicalAddress: investor.physicalAddress ?? '',
      taxId: investor.taxId ?? '',
    },
  })

  const onSubmit = (data: z.infer<typeof contactSchema>) => {
    update.mutate({
      ...data,
      preferredCurrencies: investor.preferredCurrencies,
      preferredChannels: investor.preferredChannels,
    }, { onSuccess: () => onClose() })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Email <span className="text-destructive">*</span></label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="email" {...register('email')} className={`${inputClassName} pl-9`} />
          </div>
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Phone <span className="text-destructive">*</span></label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="tel" {...register('phone')} className={`${inputClassName} pl-9`} />
          </div>
          {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Physical Address</label>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input type="text" {...register('physicalAddress')} className={`${inputClassName} pl-9`} placeholder="Street address" />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Tax ID / KRA PIN</label>
        <input type="text" {...register('taxId')} className={inputClassName} placeholder="Tax identification number" />
      </div>

      {update.isError && (
        <p className="text-sm text-destructive">{(update.error as any)?.response?.data?.message || 'Failed to update.'}</p>
      )}

      <div className="flex justify-end gap-3 border-t pt-4">
        <button type="button" onClick={onClose} className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">Cancel</button>
        <button type="submit" disabled={update.isPending} className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {update.isPending ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}

/* ─── Preferences Tab ─── */

function PreferencesTab({ investor, onClose }: { investor: Investor; onClose: () => void }) {
  const update = useUpdateInvestor(investor.id)
  const { watch, setValue, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      preferredCurrencies: investor.preferredCurrencies,
      preferredChannels: investor.preferredChannels,
    },
  })

  const currencies = watch('preferredCurrencies') ?? []
  const channels = watch('preferredChannels') ?? []

  const onSubmit = (data: z.infer<typeof preferencesSchema>) => {
    update.mutate({
      email: investor.email,
      phone: investor.phone,
      physicalAddress: investor.physicalAddress,
      taxId: investor.taxId,
      ...data,
    }, { onSuccess: () => onClose() })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <label className="text-sm font-medium">Currencies <span className="text-destructive">*</span></label>
        <p className="text-xs text-muted-foreground">Currencies this investor can transact in.</p>
        <MultiSelect
          options={CURRENCIES}
          selected={currencies}
          onChange={(vals) => setValue('preferredCurrencies', vals, { shouldValidate: true })}
          placeholder="Select currencies..."
          error={errors.preferredCurrencies?.message}
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium">Notification Channels <span className="text-destructive">*</span></label>
        <p className="text-xs text-muted-foreground">How this investor prefers to receive communications.</p>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map((ch) => {
            const isChecked = channels.includes(ch.value)
            return (
              <button
                key={ch.value}
                type="button"
                onClick={() => {
                  const next = isChecked ? channels.filter((v) => v !== ch.value) : [...channels, ch.value]
                  setValue('preferredChannels', next, { shouldValidate: true })
                }}
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                  isChecked ? 'border-primary bg-primary/10 text-foreground' : 'border-input text-muted-foreground hover:bg-muted'
                }`}
              >
                <span className={`flex h-4 w-4 items-center justify-center rounded border text-xs ${isChecked ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}`}>
                  {isChecked && '✓'}
                </span>
                {ch.label}
              </button>
            )
          })}
        </div>
        {errors.preferredChannels && <p className="text-xs text-destructive">{errors.preferredChannels.message}</p>}
      </div>

      {update.isError && (
        <p className="text-sm text-destructive">{(update.error as any)?.response?.data?.message || 'Failed to update.'}</p>
      )}

      <div className="flex justify-end gap-3 border-t pt-4">
        <button type="button" onClick={onClose} className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">Cancel</button>
        <button type="submit" disabled={update.isPending} className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {update.isPending ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}

/* ─── Payment Methods Tab ─── */

function PaymentMethodsTab({ investor }: { investor: Investor }) {
  const [adding, setAdding] = useState(false)
  const { data: methodsData, isLoading } = usePaymentMethods(investor.id)
  const createMethod = useCreatePaymentMethod(investor.id)
  const deleteMethod = useDeletePaymentMethod(investor.id)
  const methods = methodsData?.data ?? []

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({
    resolver: zodResolver(addMethodSchema),
    defaultValues: { method: 'BANK_TRANSFER', label: '', accountName: '', accountNumber: '', bankName: '', branchCode: '', mobileProvider: '', currency: 'KES', isDefault: false },
  })

  const selectedMethod = watch('method')
  const methodLabel = (val: string) => PAYMENT_METHODS.find((m) => m.value === val)?.label ?? val

  const onSubmit = (data: z.infer<typeof addMethodSchema>) => {
    createMethod.mutate(data, {
      onSuccess: () => { setAdding(false); reset() },
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Manage payment methods for receiving funds.</p>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
            <Plus className="h-3 w-3" /> Add
          </button>
        )}
      </div>

      {/* Add form */}
      {adding && (
        <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Type</label>
              <select {...register('method')} className={inputClassName}>
                {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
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
                {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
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
                  {MOBILE_PROVIDERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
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

          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" {...register('isDefault')} className="rounded border-input" />
            Set as default
          </label>

          <div className="flex justify-end gap-3 border-t pt-3">
            <button type="button" onClick={() => { setAdding(false); reset() }} className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted">Cancel</button>
            <button type="button" onClick={handleSubmit(onSubmit)} disabled={createMethod.isPending} className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {createMethod.isPending ? 'Adding...' : 'Add Method'}
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : methods.length === 0 && !adding ? (
        <div className="rounded-lg border border-dashed py-8 text-center">
          <CreditCard className="mx-auto h-6 w-6 text-muted-foreground/50" />
          <p className="mt-2 text-sm text-muted-foreground">No payment methods yet</p>
          <button type="button" onClick={() => setAdding(true)} className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-3 w-3" /> Add Payment Method
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {methods.map((pm) => {
            const Icon = methodIcons[pm.method] ?? Wallet
            return (
              <div key={pm.id} className={`group rounded-lg border p-3 transition-colors ${pm.isDefault ? 'border-primary/30 bg-primary/5' : 'hover:bg-muted/30'}`}>
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium truncate">{pm.label}</span>
                      {pm.isDefault && (
                        <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">Default</span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span>{methodLabel(pm.method)}</span>
                      {pm.currency && <><span className="text-border">·</span><span>{pm.currency}</span></>}
                    </div>
                    {(pm.bankName || pm.mobileProvider || pm.accountNumber) && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        {pm.bankName && <span>{pm.bankName}{pm.branchCode ? ` (${pm.branchCode})` : ''}</span>}
                        {pm.mobileProvider && <span>{pm.mobileProvider}</span>}
                        {pm.accountNumber && <span className="ml-1 font-mono">····{pm.accountNumber.slice(-4)}</span>}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMethod.mutate(pm.id)}
                    disabled={deleteMethod.isPending}
                    className="shrink-0 rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ─── Next of Kin Tab ─── */

function NextOfKinTab({ investor, onClose }: { investor: Investor; onClose: () => void }) {
  const { data: nokData, isLoading } = useNextOfKin(investor.id)
  const updateNok = useUpdateNextOfKin(investor.id)
  const nextOfKin = nokData?.data ?? null

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(nextOfKinSchema),
    values: {
      fullName: nextOfKin?.fullName ?? '',
      relationship: nextOfKin?.relationship ?? '',
      phone: nextOfKin?.phone ?? '',
      email: nextOfKin?.email ?? '',
      physicalAddress: nextOfKin?.physicalAddress ?? '',
    },
  })

  const onSubmit = (data: z.infer<typeof nextOfKinSchema>) => {
    updateNok.mutate(data, { onSuccess: () => onClose() })
  }

  if (isLoading) {
    return <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />)}</div>
  }

  if (!nextOfKin) {
    return (
      <div className="rounded-lg border border-dashed py-8 text-center">
        <User className="mx-auto h-6 w-6 text-muted-foreground/50" />
        <p className="mt-2 text-sm text-muted-foreground">No next of kin on file</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Full Name <span className="text-destructive">*</span></label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="text" {...register('fullName')} className={`${inputClassName} pl-9`} />
          </div>
          {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Relationship <span className="text-destructive">*</span></label>
          <input type="text" {...register('relationship')} className={inputClassName} placeholder="e.g. Spouse, Sibling" />
          {errors.relationship && <p className="text-xs text-destructive">{errors.relationship.message}</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Phone <span className="text-destructive">*</span></label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="tel" {...register('phone')} className={`${inputClassName} pl-9`} />
          </div>
          {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="email" {...register('email')} className={`${inputClassName} pl-9`} />
          </div>
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="text-sm font-medium">Physical Address</label>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input type="text" {...register('physicalAddress')} className={`${inputClassName} pl-9`} />
        </div>
      </div>

      {updateNok.isError && (
        <p className="text-sm text-destructive">{(updateNok.error as any)?.response?.data?.message || 'Failed to update.'}</p>
      )}

      <div className="flex justify-end gap-3 border-t pt-4">
        <button type="button" onClick={onClose} className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted">Cancel</button>
        <button type="submit" disabled={updateNok.isPending} className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {updateNok.isPending ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  )
}

/* ─── Main Modal ─── */

interface EditInvestorModalProps {
  investor: Investor
  onClose: () => void
}

export function EditInvestorModal({ investor, onClose }: EditInvestorModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('contact')

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 backdrop-blur-sm p-4 pt-[5vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative overflow-hidden rounded-t-xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary font-bold">
                {investor.firstName?.charAt(0)}{investor.surname?.charAt(0)}
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight">
                  Edit — {investor.firstName} {investor.surname}
                </h2>
                <p className="text-sm text-muted-foreground font-mono">{investor.investorCode}</p>
              </div>
            </div>
            <button onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground hover:bg-background/80 hover:text-foreground transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b px-6 overflow-x-auto">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === key
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="px-6 py-5">
          {activeTab === 'contact' && <ContactTab investor={investor} onClose={onClose} />}
          {activeTab === 'preferences' && <PreferencesTab investor={investor} onClose={onClose} />}
          {activeTab === 'payments' && <PaymentMethodsTab investor={investor} />}
          {activeTab === 'nextOfKin' && <NextOfKinTab investor={investor} onClose={onClose} />}
        </div>
      </div>
    </div>
  )
}
