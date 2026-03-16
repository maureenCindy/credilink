import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pencil, X, Ban, PauseCircle, Plus, Trash2 } from 'lucide-react'
import { useInvestor, useNextOfKin, useUpdateInvestor, usePaymentMethods, useCreatePaymentMethod, useDeletePaymentMethod } from '@/hooks/useInvestors'
import { EditNextOfKinModal } from '@/components/investors/EditNextOfKinModal'
import { CURRENCIES, CHANNELS, PAYMENT_METHODS, MOBILE_PROVIDERS } from '@/components/investors/InvestorForm'
import { StatusBadge } from '@/components/common/StatusBadge'
import { cn } from '@/lib/utils'
import type { Investor, NextOfKin } from '@/types/investor.types'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const TABS = ['Personal Info', 'Contact Info', 'Payment Details', 'Preferences', 'Next of Kin'] as const
type Tab = (typeof TABS)[number]

/* ─── Shared helpers ─── */

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value || '-'}</dd>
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
                {isChecked && '✓'}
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

function buildUpdatePayload(investor: Investor, overrides: Record<string, unknown>) {
  return {
    email: (overrides.email as string) ?? investor.email,
    phone: (overrides.phone as string) ?? investor.phone,
    physicalAddress: (overrides.physicalAddress as string) ?? investor.physicalAddress ?? '',
    preferredCurrencies: (overrides.preferredCurrencies as string[]) ?? investor.preferredCurrencies ?? [],
    preferredChannels: (overrides.preferredChannels as string[]) ?? investor.preferredChannels ?? [],
    bankName: (overrides.bankName as string) ?? investor.bankName ?? '',
    bankAccountNumber: (overrides.bankAccountNumber as string) ?? investor.bankAccountNumber ?? '',
    bankBranchCode: (overrides.bankBranchCode as string) ?? investor.bankBranchCode ?? '',
    taxId: (overrides.taxId as string) ?? investor.taxId ?? '',
  }
}

/* ─── Tab: Personal Info (read-only) ─── */

function PersonalInfoTab({ investor }: { investor: Investor }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Identity</h3>
        <StatusBadge status={investor.status} variant="investor" />
      </div>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Investor Code" value={investor.investorCode} />
        <Field label="First Name" value={investor.firstName} />
        <Field label="Surname" value={investor.surname} />
        <Field label="National ID" value={investor.nationalId} />
      </dl>
      <p className="text-xs text-muted-foreground border-t pt-4">
        Created {new Date(investor.createdAt).toLocaleDateString()}
      </p>
    </div>
  )
}

/* ─── Tab: Contact Info (editable) ─── */

const contactSchema = z.object({
  email: z.string().email('Invalid email'),
  phone: z.string().min(1, 'Phone is required'),
  physicalAddress: z.string().optional(),
})

function ContactInfoTab({ investor }: { investor: Investor }) {
  const [editing, setEditing] = useState(false)
  const update = useUpdateInvestor(investor.id)
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(contactSchema),
    values: { email: investor.email, phone: investor.phone, physicalAddress: investor.physicalAddress ?? '' },
  })

  const onSubmit = (data: z.infer<typeof contactSchema>) => {
    update.mutate(buildUpdatePayload(investor, data), { onSuccess: () => setEditing(false) })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Contact Information</h3>
        {editing ? <CancelButton onClick={() => setEditing(false)} /> : <EditButton onClick={() => setEditing(true)} />}
      </div>

      {editing ? (
        <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Email <span className="text-destructive">*</span></label>
              <input type="email" {...register('email')} className={inputClassName} />
              {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Phone <span className="text-destructive">*</span></label>
              <input type="tel" {...register('phone')} className={inputClassName} />
              {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Physical Address</label>
            <input type="text" {...register('physicalAddress')} className={inputClassName} />
          </div>
          <div className="flex justify-end gap-3 border-t pt-4">
            <button type="button" onClick={() => setEditing(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
            <SaveButton onClick={handleSubmit(onSubmit)} loading={update.isPending} />
          </div>
        </form>
      ) : (
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Email" value={investor.email} />
          <Field label="Phone" value={investor.phone} />
          <Field label="Physical Address" value={investor.physicalAddress} />
        </dl>
      )}
    </div>
  )
}

/* ─── Tab: Payment Details ─── */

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

function PaymentDetailsTab({ investor }: { investor: Investor }) {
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

  const onSubmit = (data: z.infer<typeof addMethodSchema>) => {
    createMethod.mutate(data, {
      onSuccess: () => { setAdding(false); reset() },
    })
  }

  const methodLabel = (val: string) => PAYMENT_METHODS.find((m) => m.value === val)?.label ?? val

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Payment Methods</h3>
        <button
          type="button"
          onClick={() => setAdding(!adding)}
          className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
        >
          {adding ? <><X className="h-3 w-3" /> Cancel</> : <><Plus className="h-3 w-3" /> Add Method</>}
        </button>
      </div>

      {/* Add form */}
      {adding && (
        <form onSubmit={(e) => e.preventDefault()} className="rounded-lg border p-4 space-y-3">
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

          <div className="flex justify-end gap-3 border-t pt-3">
            <button type="button" onClick={() => { setAdding(false); reset() }} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <SaveButton onClick={handleSubmit(onSubmit)} loading={createMethod.isPending} />
          </div>
        </form>
      )}

      {/* Methods list */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : methods.length === 0 ? (
        <p className="text-sm text-muted-foreground">No payment methods on file. Click "Add Method" to get started.</p>
      ) : (
        <div className="space-y-2">
          {methods.map((pm) => (
            <div key={pm.id} className={cn('rounded-lg border p-3', pm.isDefault && 'border-primary/40 bg-primary/5')}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{pm.label}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {methodLabel(pm.method)}
                  </span>
                  {pm.currency && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {pm.currency}
                    </span>
                  )}
                  {pm.isDefault && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      Default
                    </span>
                  )}
                </div>
                <button
                  onClick={() => deleteMethod.mutate(pm.id)}
                  disabled={deleteMethod.isPending}
                  className="rounded p-1 text-muted-foreground hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {pm.accountName && <span>Account: {pm.accountName}</span>}
                {pm.bankName && <span>Bank: {pm.bankName}{pm.branchCode ? ` (${pm.branchCode})` : ''}</span>}
                {pm.mobileProvider && <span>Provider: {pm.mobileProvider}</span>}
                {pm.accountNumber && <span>No: {pm.accountNumber}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Legacy tax ID */}
      {investor.taxId && (
        <div className="border-t pt-4">
          <Field label="Tax ID / KRA PIN" value={investor.taxId} />
        </div>
      )}
    </div>
  )
}

/* ─── Tab: Preferences (editable) ─── */

const preferencesSchema = z.object({
  preferredCurrencies: z.array(z.string()).min(1, 'Select at least one currency'),
  preferredChannels: z.array(z.string()).min(1, 'Select at least one channel'),
})

function PreferencesTab({ investor }: { investor: Investor }) {
  const [editing, setEditing] = useState(false)
  const update = useUpdateInvestor(investor.id)
  const { handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(preferencesSchema),
    values: {
      preferredCurrencies: investor.preferredCurrencies ?? [],
      preferredChannels: investor.preferredChannels ?? [],
    },
  })

  const selectedCurrencies = watch('preferredCurrencies') ?? []
  const selectedChannels = watch('preferredChannels') ?? []

  const onSubmit = (data: z.infer<typeof preferencesSchema>) => {
    update.mutate(buildUpdatePayload(investor, data), { onSuccess: () => setEditing(false) })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Preferences</h3>
        {editing ? <CancelButton onClick={() => setEditing(false)} /> : <EditButton onClick={() => setEditing(true)} />}
      </div>

      {editing ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-medium">Loan Currencies <span className="text-destructive">*</span></label>
            <p className="text-xs text-muted-foreground">Currencies this investor can provide loans in.</p>
            <CheckboxGroup
              options={CURRENCIES}
              selected={selectedCurrencies}
              onChange={(vals) => setValue('preferredCurrencies', vals, { shouldValidate: true })}
              error={errors.preferredCurrencies?.message}
            />
          </div>
          <div className="space-y-2 border-t pt-4">
            <label className="text-sm font-medium">Notification Channels <span className="text-destructive">*</span></label>
            <p className="text-xs text-muted-foreground">How this investor prefers to receive communications.</p>
            <CheckboxGroup
              options={CHANNELS}
              selected={selectedChannels}
              onChange={(vals) => setValue('preferredChannels', vals, { shouldValidate: true })}
              error={errors.preferredChannels?.message}
            />
          </div>
          <div className="flex justify-end gap-3 border-t pt-4">
            <button type="button" onClick={() => setEditing(false)} className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted">Cancel</button>
            <SaveButton onClick={handleSubmit(onSubmit)} loading={update.isPending} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h4 className="mb-2 text-sm font-medium text-muted-foreground">Loan Currencies</h4>
            <div className="flex flex-wrap gap-1.5">
              {investor.preferredCurrencies?.length > 0 ? (
                investor.preferredCurrencies.map((c) => (
                  <span key={c} className="inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{c}</span>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">None configured</span>
              )}
            </div>
          </div>
          <div className="border-t pt-4">
            <h4 className="mb-2 text-sm font-medium text-muted-foreground">Notification Channels</h4>
            <div className="flex flex-wrap gap-1.5">
              {investor.preferredChannels?.length > 0 ? (
                investor.preferredChannels.map((ch) => (
                  <span key={ch} className="inline-flex items-center rounded-md bg-secondary/20 px-2.5 py-1 text-xs font-medium text-secondary-foreground">{ch}</span>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">None configured</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Tab: Next of Kin (editable via modal) ─── */

function NextOfKinTab({ investorId, nextOfKin, loading }: { investorId: string; nextOfKin: NextOfKin | null; loading: boolean }) {
  const [editOpen, setEditOpen] = useState(false)

  if (loading) {
    return <p className="text-sm text-muted-foreground py-4">Loading next of kin...</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Next of Kin</h3>
        {nextOfKin && <EditButton onClick={() => setEditOpen(true)} />}
      </div>

      {nextOfKin ? (
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Full Name" value={nextOfKin.fullName} />
          <Field label="Relationship" value={nextOfKin.relationship} />
          <Field label="Phone" value={nextOfKin.phone} />
          {nextOfKin.email && <Field label="Email" value={nextOfKin.email} />}
          {nextOfKin.physicalAddress && <Field label="Physical Address" value={nextOfKin.physicalAddress} />}
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">No next of kin information on file.</p>
      )}

      <EditNextOfKinModal
        investorId={investorId}
        nextOfKin={nextOfKin}
        open={editOpen}
        onClose={() => setEditOpen(false)}
      />
    </div>
  )
}

/* ─── Page ─── */

export default function InvestorDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: investorData, isLoading: investorLoading } = useInvestor(id!)
  const { data: nokData, isLoading: nokLoading } = useNextOfKin(id!)
  const [activeTab, setActiveTab] = useState<Tab>('Personal Info')

  const investor = investorData?.data
  const nextOfKin = nokData?.data ?? null

  if (investorLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Loading investor details...</p>
      </div>
    )
  }

  if (!investor) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-lg font-medium">Investor not found</p>
        <Link to="/investors" className="mt-4 text-sm font-medium text-primary hover:underline">
          Back to investors
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            to="/investors"
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {investor.firstName} {investor.surname}
            </h1>
            <p className="text-muted-foreground">{investor.investorCode}</p>
          </div>
        </div>

        {/* Top Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-4 text-sm font-medium text-muted-foreground hover:bg-muted"
            title="Coming soon"
          >
            <PauseCircle className="h-3.5 w-3.5" />
            Suspend
          </button>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-destructive/50 px-4 text-sm font-medium text-destructive hover:bg-destructive/5"
            title="Coming soon"
          >
            <Ban className="h-3.5 w-3.5" />
            Disable
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === tab
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="rounded-lg border bg-card p-6">
        {activeTab === 'Personal Info' && <PersonalInfoTab investor={investor} />}
        {activeTab === 'Contact Info' && <ContactInfoTab investor={investor} />}
        {activeTab === 'Payment Details' && <PaymentDetailsTab investor={investor} />}
        {activeTab === 'Preferences' && <PreferencesTab investor={investor} />}
        {activeTab === 'Next of Kin' && <NextOfKinTab investorId={investor.id} nextOfKin={nextOfKin} loading={nokLoading} />}
      </div>
    </div>
  )
}
