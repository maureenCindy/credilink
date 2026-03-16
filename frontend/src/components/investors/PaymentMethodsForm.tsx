import { Plus, Trash2 } from 'lucide-react'
import type { UseFormWatch, UseFormSetValue } from 'react-hook-form'
import type { CreateInvestorFormData } from '@/schemas/investor.schema'
import { PAYMENT_METHODS, MOBILE_PROVIDERS, CURRENCIES } from '@/components/investors/InvestorForm'
import { useState } from 'react'

const inputClassName =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

interface PaymentMethodsFormProps {
  watch: UseFormWatch<CreateInvestorFormData>
  setValue: UseFormSetValue<CreateInvestorFormData>
}

interface DraftPaymentMethod {
  method: string
  label: string
  accountName: string
  accountNumber: string
  bankName: string
  branchCode: string
  mobileProvider: string
  currency: string
  isDefault: boolean
}

const emptyDraft: DraftPaymentMethod = {
  method: 'BANK_TRANSFER',
  label: '',
  accountName: '',
  accountNumber: '',
  bankName: '',
  branchCode: '',
  mobileProvider: '',
  currency: 'KES',
  isDefault: false,
}

export function PaymentMethodsForm({ watch, setValue }: PaymentMethodsFormProps) {
  const methods = watch('paymentMethods') ?? []
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<DraftPaymentMethod>({ ...emptyDraft })
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({})

  const updateDraft = (field: keyof DraftPaymentMethod, value: string | boolean) => {
    setDraft((prev) => ({ ...prev, [field]: value }))
    setDraftErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validateDraft = () => {
    const errs: Record<string, string> = {}
    if (!draft.label.trim()) errs.label = 'Label is required'
    if (!draft.currency.trim()) errs.currency = 'Currency is required'
    setDraftErrors(errs)
    return Object.keys(errs).length === 0
  }

  const addMethod = () => {
    if (!validateDraft()) return
    const newMethod = { ...draft }
    // If this is the first method and none are default, make it default
    if (methods.length === 0 && !newMethod.isDefault) {
      newMethod.isDefault = true
    }
    // If marking as default, clear default from others
    const updated = newMethod.isDefault
      ? methods.map((m) => ({ ...m, isDefault: false }))
      : [...methods]
    setValue('paymentMethods', [...updated, newMethod], { shouldValidate: true })
    setDraft({ ...emptyDraft })
    setDraftErrors({})
    setAdding(false)
  }

  const removeMethod = (index: number) => {
    const updated = methods.filter((_, i) => i !== index)
    // If we removed the default, make the first one default
    if (updated.length > 0 && !updated.some((m) => m.isDefault)) {
      updated[0] = { ...updated[0], isDefault: true }
    }
    setValue('paymentMethods', updated, { shouldValidate: true })
  }

  const methodLabel = (val: string) => PAYMENT_METHODS.find((m) => m.value === val)?.label ?? val

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium">Payment Methods</h3>
          <p className="text-xs text-muted-foreground">
            Add the investor's preferred payment methods for receiving funds.
          </p>
        </div>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
          >
            <Plus className="h-3 w-3" />
            Add Method
          </button>
        )}
      </div>

      {/* Add form */}
      {adding && (
        <div className="rounded-lg border p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Type</label>
              <select
                value={draft.method}
                onChange={(e) => updateDraft('method', e.target.value)}
                className={inputClassName}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Label <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                value={draft.label}
                onChange={(e) => updateDraft('label', e.target.value)}
                className={inputClassName}
                placeholder="e.g. KCB Current Account"
              />
              {draftErrors.label && (
                <p className="text-xs text-destructive">{draftErrors.label}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">
                Currency <span className="text-destructive">*</span>
              </label>
              <select
                value={draft.currency}
                onChange={(e) => updateDraft('currency', e.target.value)}
                className={inputClassName}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              {draftErrors.currency && (
                <p className="text-xs text-destructive">{draftErrors.currency}</p>
              )}
            </div>
          </div>

          {draft.method === 'BANK_TRANSFER' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Bank Name</label>
                <input
                  type="text"
                  value={draft.bankName}
                  onChange={(e) => updateDraft('bankName', e.target.value)}
                  className={inputClassName}
                  placeholder="Bank name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Account Number</label>
                <input
                  type="text"
                  value={draft.accountNumber}
                  onChange={(e) => updateDraft('accountNumber', e.target.value)}
                  className={inputClassName}
                  placeholder="Account number"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Branch Code</label>
                <input
                  type="text"
                  value={draft.branchCode}
                  onChange={(e) => updateDraft('branchCode', e.target.value)}
                  className={inputClassName}
                  placeholder="Branch code"
                />
              </div>
            </div>
          )}

          {draft.method === 'MOBILE_MONEY' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Provider</label>
                <select
                  value={draft.mobileProvider}
                  onChange={(e) => updateDraft('mobileProvider', e.target.value)}
                  className={inputClassName}
                >
                  <option value="">Select provider...</option>
                  {MOBILE_PROVIDERS.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Phone Number</label>
                <input
                  type="text"
                  value={draft.accountNumber}
                  onChange={(e) => updateDraft('accountNumber', e.target.value)}
                  className={inputClassName}
                  placeholder="+254700000000"
                />
              </div>
            </div>
          )}

          {(draft.method === 'BANK_TRANSFER' || draft.method === 'MOBILE_MONEY') && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Account Name</label>
              <input
                type="text"
                value={draft.accountName}
                onChange={(e) => updateDraft('accountName', e.target.value)}
                className={inputClassName}
                placeholder="Account holder name"
              />
            </div>
          )}

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={draft.isDefault}
                onChange={(e) => updateDraft('isDefault', e.target.checked)}
                className="rounded border-input"
              />
              Set as default
            </label>
          </div>

          <div className="flex justify-end gap-3 border-t pt-3">
            <button
              type="button"
              onClick={() => { setAdding(false); setDraft({ ...emptyDraft }); setDraftErrors({}) }}
              className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={addMethod}
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {/* Methods list */}
      {methods.length === 0 && !adding ? (
        <div className="rounded-lg border border-dashed p-6 text-center">
          <p className="text-sm text-muted-foreground">
            No payment methods added yet. You can add them now or later from the investor's profile.
          </p>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-3 w-3" />
            Add Payment Method
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {methods.map((pm, i) => (
            <div
              key={i}
              className={`rounded-lg border p-3 ${pm.isDefault ? 'border-primary/40 bg-primary/5' : ''}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{pm.label || pm.method}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {methodLabel(pm.method)}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {pm.currency}
                  </span>
                  {pm.isDefault && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      Default
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeMethod(i)}
                  className="rounded p-1 text-muted-foreground hover:text-red-600"
                  title="Remove"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {pm.accountName && <span>Account: {pm.accountName}</span>}
                {pm.bankName && (
                  <span>
                    Bank: {pm.bankName}
                    {pm.branchCode ? ` (${pm.branchCode})` : ''}
                  </span>
                )}
                {pm.mobileProvider && <span>Provider: {pm.mobileProvider}</span>}
                {pm.accountNumber && <span>No: {pm.accountNumber}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
