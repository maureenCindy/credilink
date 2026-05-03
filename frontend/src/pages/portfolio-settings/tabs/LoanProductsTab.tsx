import { useState } from 'react'
import { Plus, Pencil, Trash2, Power, Info } from 'lucide-react'
import { useLoanProducts, useCreateLoanProduct, useUpdateLoanProduct, useDeleteLoanProduct, useActivateLoanProduct, useDeactivateLoanProduct } from '@/hooks/useLoanProducts'
import { cn } from '@/lib/utils'
import type { LoanProduct, CreateLoanProductRequest, InterestMethod, CompoundingFrequency, PaymentFrequency, PrincipalPaymentType, InterestPaymentTiming, GracePeriodType } from '@/types/loan-product.types'

// ── InfoTip — hover/click info icon with description + example ──

function InfoTip({ info }: { info: { desc: string; example: string } }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative inline-block ml-1 align-middle">
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); setOpen((o) => !o) }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="inline-flex items-center justify-center rounded-full text-muted-foreground/50 hover:text-muted-foreground transition-colors"
      >
        <Info className="h-3 w-3" />
      </button>
      {open && (
        <div className="absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-lg border bg-popover p-3 text-xs shadow-lg">
          <p className="text-foreground">{info.desc}</p>
          <p className="mt-1.5 rounded bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">{info.example}</p>
          <div className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-border" />
        </div>
      )}
    </span>
  )
}

// ── Field info definitions ──

const FIELD_INFO = {
  interestMethod: { desc: 'How interest accrues on the loan balance. Simple interest is calculated on the original principal only. Compound interest is calculated on principal plus accumulated interest.', example: '$10,000 at 12% PA for 1 year: Simple = $1,200 interest. Compound monthly = $1,268 interest.' },
  compounding: { desc: 'How often accrued interest is added to the principal for the next calculation period.', example: 'Monthly compounding on a 12% PA loan applies 1% each month to the growing balance.' },
  rateFrequency: { desc: 'Whether the interest rate is expressed per year (PA) or per month (PM). A 1% PM rate is equivalent to 12% PA.', example: '12% PA = 1% per month. If you enter 1% PM, the system treats it as 12% PA.' },
  allowedFrequencies: { desc: 'Which repayment frequencies borrowers can choose from when creating a loan with this product.', example: 'Allow Monthly and Quarterly — borrower picks one at loan creation.' },
  defaultFrequency: { desc: 'The pre-selected repayment frequency when creating a loan. Must be one of the allowed frequencies.', example: 'Default Monthly — user can switch to Quarterly if allowed.' },
  principalPaymentType: { desc: 'How the principal (borrowed amount) is repaid over the loan term.', example: 'Amortized: equal payments of $887/mo. Equal Principal: $833 principal + declining interest. Bullet: $0 until maturity then full amount.' },
  interestTiming: { desc: 'When interest payments are due relative to the loan schedule.', example: 'Periodic: interest paid each instalment. Upfront: all interest on day 1. Capitalized: interest added to principal, paid at maturity.' },
  gracePeriod: { desc: 'An initial period where some or all payments are deferred. Principal Only means interest is still due. Full means no payments at all.', example: '3-month principal-only grace: borrower pays only interest for months 1-3, then full instalments from month 4.' },
  graceDuration: { desc: 'Number of payment periods in the grace window before normal repayments begin.', example: 'Grace duration of 3 on a monthly loan = 3 months of deferred principal.' },
  defaultRate: { desc: 'The pre-filled interest rate when creating a loan with this product. The user can override it within the min/max bounds.', example: 'Default 12% PA — new loans start at 12% but can be adjusted to 10-15%.' },
  minRate: { desc: 'The lowest interest rate allowed for loans using this product.', example: 'Min 8% PA prevents creating a loan at 5% which may not cover costs.' },
  maxRate: { desc: 'The highest interest rate allowed for loans using this product.', example: 'Max 20% PA prevents accidentally entering 200% instead of 20%.' },
  defaultTenor: { desc: 'The pre-filled loan duration in months when creating a loan with this product.', example: 'Default 12 months — user can change within min/max bounds.' },
  minTenor: { desc: 'The shortest loan duration allowed in months.', example: 'Min 3 months prevents very short-term loans that may not be viable.' },
  maxTenor: { desc: 'The longest loan duration allowed in months.', example: 'Max 60 months (5 years) caps long-term exposure.' },
  minPrincipal: { desc: 'The smallest loan amount allowed for this product.', example: 'Min $1,000 prevents micro-loans that are costly to administer.' },
  maxPrincipal: { desc: 'The largest loan amount allowed for this product.', example: 'Max $50,000 caps exposure per loan.' },
} as const

// ── Label helper ──

function Label({ text, info }: { text: string; info?: { desc: string; example: string } }) {
  return (
    <label className="flex items-center text-xs font-medium text-muted-foreground">
      {text}
      {info && <InfoTip info={info} />}
    </label>
  )
}

// ── Constants ──

const INPUT = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm'

const INTEREST_METHODS: { value: InterestMethod; label: string }[] = [
  { value: 'SIMPLE', label: 'Simple Interest' },
  { value: 'COMPOUND', label: 'Compound Interest' },
]
const COMPOUNDING: { value: CompoundingFrequency; label: string }[] = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'YEARLY', label: 'Yearly' },
]
const FREQUENCIES: { value: PaymentFrequency; label: string }[] = [
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'BI_WEEKLY', label: 'Bi-Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'SEMI_ANNUALLY', label: 'Semi-Annually' },
  { value: 'ANNUALLY', label: 'Annually' },
  { value: 'BULLET', label: 'One payment at maturity' },
]
// Principal-type dropdown intentionally excludes BULLET — see the wizard for the full
// rationale. A loan with frequency=BULLET auto-couples principal-type to BULLET; the
// product CRUD UI hides this field entirely when BULLET is the only allowed frequency.
const PRINCIPAL_TYPES: { value: PrincipalPaymentType; label: string }[] = [
  { value: 'AMORTIZED', label: 'Amortized — equal payments' },
  { value: 'EQUAL_PRINCIPAL', label: 'Equal principal — declining payments' },
  { value: 'INTEREST_ONLY', label: 'Interest-only — principal at maturity' },
]
const INTEREST_TIMINGS: { value: InterestPaymentTiming; label: string }[] = [
  { value: 'PERIODIC', label: 'Periodic (with each instalment)' },
  { value: 'UPFRONT', label: 'Upfront (all interest first)' },
  { value: 'CAPITALIZED', label: 'Capitalized (added to principal)' },
]
const GRACE_TYPES: { value: GracePeriodType; label: string }[] = [
  { value: 'NONE', label: 'None' },
  { value: 'PRINCIPAL_ONLY', label: 'Principal Only' },
  { value: 'FULL', label: 'Full Grace' },
]
const RATE_FREQUENCIES = [
  { value: 'PA', label: 'Per Annum (PA)' },
  { value: 'PM', label: 'Per Month (PM)' },
]

const EMPTY_FORM: CreateLoanProductRequest = {
  name: '', interestMethod: 'SIMPLE', allowedPaymentFrequencies: ['MONTHLY'],
  defaultPaymentFrequency: 'MONTHLY', principalPaymentType: 'AMORTIZED', rateFrequency: 'PA',
}

// ── Main Component ──

export function LoanProductsTab({ portfolioId }: { portfolioId: string }) {
  const { data: products, isLoading } = useLoanProducts(portfolioId)
  const createProduct = useCreateLoanProduct(portfolioId)
  const updateProduct = useUpdateLoanProduct(portfolioId)
  const deleteProduct = useDeleteLoanProduct(portfolioId)
  const activateProduct = useActivateLoanProduct(portfolioId)
  const deactivateProduct = useDeactivateLoanProduct(portfolioId)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<LoanProduct | null>(null)
  const [form, setForm] = useState<CreateLoanProductRequest>({ ...EMPTY_FORM })

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY_FORM }); setShowForm(true) }
  const openEdit = (p: LoanProduct) => {
    setEditing(p)
    setForm({
      name: p.name, description: p.description ?? undefined,
      interestMethod: p.interestMethod, compoundingFrequency: p.compoundingFrequency,
      rateFrequency: p.rateFrequency,
      allowedPaymentFrequencies: p.allowedPaymentFrequencies,
      defaultPaymentFrequency: p.defaultPaymentFrequency,
      principalPaymentType: p.principalPaymentType,
      interestPaymentTiming: p.interestPaymentTiming, gracePeriodType: p.gracePeriodType,
      gracePeriodDuration: p.gracePeriodDuration,
      defaultRate: p.defaultRate ? parseFloat(p.defaultRate) : undefined,
      defaultTenor: p.defaultTenor ?? undefined,
      minPrincipal: p.minPrincipal ? parseFloat(p.minPrincipal) : undefined,
      maxPrincipal: p.maxPrincipal ? parseFloat(p.maxPrincipal) : undefined,
      minRate: p.minRate ? parseFloat(p.minRate) : undefined,
      maxRate: p.maxRate ? parseFloat(p.maxRate) : undefined,
      minTenor: p.minTenor ?? undefined, maxTenor: p.maxTenor ?? undefined,
      currency: p.currency ?? undefined,
    })
    setShowForm(true)
  }
  const handleSave = () => {
    // When the product only supports BULLET frequency, the principal-type dimension is
    // meaningless — auto-couple it to BULLET on save so the data shape stays consistent
    // with what the engine expects. Mirrors the wizard's BULLET-coupling rule.
    const onlyBullet = form.allowedPaymentFrequencies?.length === 1 && form.allowedPaymentFrequencies[0] === 'BULLET'
    const payload = onlyBullet
      ? { ...form, principalPaymentType: 'BULLET' as PrincipalPaymentType }
      : form
    if (editing) {
      updateProduct.mutate({ id: editing.id, data: payload }, { onSuccess: () => setShowForm(false) })
    } else {
      createProduct.mutate(payload, { onSuccess: () => setShowForm(false) })
    }
  }
  const set = <K extends keyof CreateLoanProductRequest>(key: K, value: CreateLoanProductRequest[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading...</p>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Loan Products</h3>
          <p className="text-xs text-muted-foreground">Define reusable loan configurations — interest, repayment, and bounds.</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="h-3.5 w-3.5" /> New Product
        </button>
      </div>

      {showForm && (
        <div className="rounded-lg border bg-card p-4 space-y-4">
          <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Product name" className={INPUT} />
          <input value={form.description ?? ''} onChange={(e) => set('description', e.target.value || undefined)} placeholder="Description (optional)" className={INPUT} />

          {/* Interest */}
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pt-1">Interest</h4>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label text="Interest Method" info={FIELD_INFO.interestMethod} />
              <select value={form.interestMethod} onChange={(e) => set('interestMethod', e.target.value as InterestMethod)} className={cn(INPUT, 'mt-1')}>
                {INTEREST_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            {form.interestMethod === 'COMPOUND' && (
              <div>
                <Label text="Compounding" info={FIELD_INFO.compounding} />
                <select value={form.compoundingFrequency ?? 'MONTHLY'} onChange={(e) => set('compoundingFrequency', e.target.value as CompoundingFrequency)} className={cn(INPUT, 'mt-1')}>
                  {COMPOUNDING.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <Label text="Rate Frequency" info={FIELD_INFO.rateFrequency} />
              <select value={form.rateFrequency ?? 'PA'} onChange={(e) => set('rateFrequency', e.target.value)} className={cn(INPUT, 'mt-1')}>
                {RATE_FREQUENCIES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          </div>

          {/* Repayment */}
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pt-1">Repayment</h4>
          <div className="space-y-3">
            <div>
              <Label text="Allowed Payment Frequencies" info={FIELD_INFO.allowedFrequencies} />
              <div className="mt-1.5 flex flex-wrap gap-2">
                {FREQUENCIES.map((f) => {
                  const checked = form.allowedPaymentFrequencies?.includes(f.value) ?? false
                  return (
                    <label key={f.value} className={cn('flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors', checked ? 'border-primary bg-primary/5 text-foreground' : 'border-input text-muted-foreground hover:border-muted-foreground/30')}>
                      <input type="checkbox" checked={checked} onChange={(e) => {
                        const current = form.allowedPaymentFrequencies ?? []
                        const next = e.target.checked ? [...current, f.value] : current.filter((v) => v !== f.value)
                        set('allowedPaymentFrequencies', next)
                        // If default was removed, reset to first allowed
                        if (!next.includes(form.defaultPaymentFrequency) && next.length > 0) {
                          set('defaultPaymentFrequency', next[0])
                        }
                      }} className="sr-only" />
                      {f.label}
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="max-w-xs">
              <Label text="Default Frequency" info={FIELD_INFO.defaultFrequency} />
              <select value={form.defaultPaymentFrequency} onChange={(e) => set('defaultPaymentFrequency', e.target.value as PaymentFrequency)} className={cn(INPUT, 'mt-1')}>
                {(form.allowedPaymentFrequencies ?? []).map((freq) => {
                  const label = FREQUENCIES.find((f) => f.value === freq)?.label ?? freq
                  return <option key={freq} value={freq}>{label}</option>
                })}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Principal-type field is only meaningful when at least one periodic frequency
                is allowed. When BULLET is the only allowed frequency, principal-type is
                auto-coupled to BULLET (set in the submit normalizer below) and hidden here. */}
            {!(form.allowedPaymentFrequencies?.length === 1 && form.allowedPaymentFrequencies[0] === 'BULLET') && (
              <div>
                <Label text="Principal Payment Type" info={FIELD_INFO.principalPaymentType} />
                <select
                  value={form.principalPaymentType === 'BULLET' ? 'INTEREST_ONLY' : form.principalPaymentType}
                  onChange={(e) => set('principalPaymentType', e.target.value as PrincipalPaymentType)}
                  className={cn(INPUT, 'mt-1')}
                >
                  {PRINCIPAL_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <Label text="Interest Timing" info={FIELD_INFO.interestTiming} />
              <select value={form.interestPaymentTiming ?? 'PERIODIC'} onChange={(e) => set('interestPaymentTiming', e.target.value as InterestPaymentTiming)} className={cn(INPUT, 'mt-1')}>
                {INTEREST_TIMINGS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <Label text="Grace Period" info={FIELD_INFO.gracePeriod} />
              <select value={form.gracePeriodType ?? 'NONE'} onChange={(e) => set('gracePeriodType', e.target.value as GracePeriodType)} className={cn(INPUT, 'mt-1')}>
                {GRACE_TYPES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
            </div>
          </div>
          {form.gracePeriodType && form.gracePeriodType !== 'NONE' && (
            <div className="max-w-xs">
              <Label text="Grace Duration (periods)" info={FIELD_INFO.graceDuration} />
              <input type="number" min={0} value={form.gracePeriodDuration ?? 0} onChange={(e) => set('gracePeriodDuration', parseInt(e.target.value) || 0)} className={cn(INPUT, 'mt-1')} />
            </div>
          )}

          {/* Defaults & bounds */}
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pt-1">Defaults & Bounds</h4>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label text={`Default Rate (% ${form.rateFrequency ?? 'PA'})`} info={FIELD_INFO.defaultRate} />
              <input type="number" step="0.01" value={form.defaultRate ?? ''} onChange={(e) => set('defaultRate', e.target.value ? parseFloat(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text={`Min Rate (% ${form.rateFrequency ?? 'PA'})`} info={FIELD_INFO.minRate} />
              <input type="number" step="0.01" value={form.minRate ?? ''} onChange={(e) => set('minRate', e.target.value ? parseFloat(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text={`Max Rate (% ${form.rateFrequency ?? 'PA'})`} info={FIELD_INFO.maxRate} />
              <input type="number" step="0.01" value={form.maxRate ?? ''} onChange={(e) => set('maxRate', e.target.value ? parseFloat(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text="Default Tenor (months)" info={FIELD_INFO.defaultTenor} />
              <input type="number" value={form.defaultTenor ?? ''} onChange={(e) => set('defaultTenor', e.target.value ? parseInt(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text="Min Tenor (months)" info={FIELD_INFO.minTenor} />
              <input type="number" value={form.minTenor ?? ''} onChange={(e) => set('minTenor', e.target.value ? parseInt(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text="Max Tenor (months)" info={FIELD_INFO.maxTenor} />
              <input type="number" value={form.maxTenor ?? ''} onChange={(e) => set('maxTenor', e.target.value ? parseInt(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text="Min Principal" info={FIELD_INFO.minPrincipal} />
              <input type="number" value={form.minPrincipal ?? ''} onChange={(e) => set('minPrincipal', e.target.value ? parseFloat(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
            <div>
              <Label text="Max Principal" info={FIELD_INFO.maxPrincipal} />
              <input type="number" value={form.maxPrincipal ?? ''} onChange={(e) => set('maxPrincipal', e.target.value ? parseFloat(e.target.value) : undefined)} className={cn(INPUT, 'mt-1')} />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={!form.name || createProduct.isPending || updateProduct.isPending} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {editing ? 'Update' : 'Create'}
            </button>
            <button onClick={() => setShowForm(false)} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">Cancel</button>
          </div>
        </div>
      )}

      {/* Product list */}
      <div className="divide-y divide-border rounded-lg border">
        {products?.map((p) => (
          <div key={p.id} className="flex items-center justify-between px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">{p.name}</p>
                <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-medium', p.isActive ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300' : 'bg-muted text-muted-foreground')}>
                  {p.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {p.interestMethod.toLowerCase()} · {p.allowedPaymentFrequencies.map((f) => f.replace(/_/g, ' ').toLowerCase()).join(', ')} · {p.principalPaymentType.replace(/_/g, ' ').toLowerCase()}
                {p.defaultRate && ` · ${p.defaultRate}% ${p.rateFrequency}`}
                {p.minRate && p.maxRate && ` (${p.minRate}–${p.maxRate}%)`}
                {p.defaultTenor && ` · ${p.defaultTenor}mo`}
                {p.minTenor && p.maxTenor && ` (${p.minTenor}–${p.maxTenor}mo)`}
              </p>
              {p.description && <p className="mt-0.5 text-[11px] text-muted-foreground/60 truncate">{p.description}</p>}
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => p.isActive ? deactivateProduct.mutate(p.id) : activateProduct.mutate(p.id)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground" title={p.isActive ? 'Deactivate' : 'Activate'}>
                <Power className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => openEdit(p)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={() => deleteProduct.mutate(p.id)} className="rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
        {products?.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">No loan products configured.</p>}
      </div>
    </div>
  )
}
