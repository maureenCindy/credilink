import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Banknote, Phone, Mail, User, Building2, Smartphone, Coins, AlertCircle } from 'lucide-react'
import type { PaymentInstructions as PaymentInstructionsType, InvestorPaymentMethod } from '@/types/task.types'

interface PaymentInstructionsProps {
  data: PaymentInstructionsType
  /** Amount owed for the installment this task represents, sourced from the schedule entry. */
  amount?: { expected: number; paid: number; currency: string }
}

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer',
  MOBILE_MONEY: 'Mobile Money',
  CASH: 'Cash',
  OTHER: 'Other',
}

const METHOD_ICON: Record<string, typeof Banknote> = {
  BANK_TRANSFER: Building2,
  MOBILE_MONEY: Smartphone,
  CASH: Coins,
  OTHER: Banknote,
}

function maskAccount(value?: string): string {
  if (!value) return ''
  if (value.length <= 4) return value
  return '*'.repeat(value.length - 4) + value.slice(-4)
}

function pickPrimary(methods: InvestorPaymentMethod[]): InvestorPaymentMethod | null {
  if (methods.length === 0) return null
  return methods.find((m) => m.isDefault) ?? (methods.length === 1 ? methods[0] : null)
}

function ContactLine({ name, phone, email }: { name?: string; phone?: string; email?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
      {name && (
        <span className="flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-muted-foreground" />
          {name}
        </span>
      )}
      {phone && (
        <a href={`tel:${phone}`} className="flex items-center gap-1.5 text-primary hover:underline">
          <Phone className="h-3.5 w-3.5" />
          {phone}
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className="flex items-center gap-1.5 text-primary hover:underline">
          <Mail className="h-3.5 w-3.5" />
          {email}
        </a>
      )}
    </div>
  )
}

function DetailRow({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline gap-3 py-1">
      <span className="w-20 shrink-0 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className={cn('text-[13px]', mono && 'font-mono')}>{value}</span>
    </div>
  )
}

function PaymentSlip({
  method, contact, amount, reference, notes,
}: {
  method: InvestorPaymentMethod
  contact: { name: string; phone?: string; email?: string }
  amount?: { expected: number; paid: number; currency: string }
  reference?: string
  notes?: string
}) {
  const Icon = METHOD_ICON[method.method] ?? METHOD_ICON.OTHER
  const methodLabel = METHOD_LABELS[method.method] ?? method.method
  const isBank = method.method === 'BANK_TRANSFER'
  const isMobile = method.method === 'MOBILE_MONEY'

  return (
    <div className="divide-y">
      {amount && <AmountInlineRow amount={amount} />}
      {reference && <ReferenceRow value={reference} />}
      {method.accountName && <DetailRow label="Pay to" value={method.accountName} />}
      {isBank && (method.bankName || method.branchCode) && (
        <DetailRow
          label="Bank"
          value={`${method.bankName ?? ''}${method.branchCode ? ` · Branch ${method.branchCode}` : ''}`.trim()}
        />
      )}
      {isMobile && method.mobileProvider && (
        <DetailRow label="Provider" value={method.mobileProvider} />
      )}
      {(isBank || isMobile) && method.accountNumber && (
        <DetailRow
          label={isMobile ? 'Phone' : 'Account'}
          value={maskAccount(method.accountNumber)}
          mono
        />
      )}
      {method.currency && (
        <DetailRow label="Currency" value={<span className="font-mono">{method.currency}</span>} />
      )}
      <DetailRow
        label="Method"
        value={
          <span className="inline-flex items-center gap-1.5">
            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
            {methodLabel}
          </span>
        }
      />
      <DetailRow label="Contact" value={<ContactLine name={contact.name} phone={contact.phone} email={contact.email} />} />
      {notes && (
        <DetailRow
          label="Notes"
          value={<span className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{notes}</span>}
        />
      )}
    </div>
  )
}

function ReferenceRow({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable — silently no-op
    }
  }
  return (
    <DetailRow
      label="Reference"
      mono
      value={
        <span className="inline-flex items-center gap-2">
          <span>{value}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="rounded px-1.5 py-0.5 font-sans text-[10.5px] font-medium text-primary hover:bg-primary/10"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </span>
      }
    />
  )
}

export function PaymentInstructions({ data, amount }: PaymentInstructionsProps) {
  const [showOthers, setShowOthers] = useState(false)
  const primary = pickPrimary(data.paymentMethods)
  const others = data.paymentMethods.filter((m) => m.id !== primary?.id)

  // No method on file — show contact-only fallback.
  if (!primary) {
    return (
      <div className="space-y-3">
        <div className="divide-y">
          {amount && <AmountInlineRow amount={amount} />}
          {data.reference && <ReferenceRow value={data.reference} />}
          <DetailRow
            label="Contact"
            value={<ContactLine name={data.lenderName} phone={data.lenderPhone} email={data.lenderEmail} />}
          />
          {data.notes && (
            <DetailRow
              label="Notes"
              value={<span className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{data.notes}</span>}
            />
          )}
        </div>
        <Notice text="No payment method on file. Reach out to confirm where to send payment." />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <PaymentSlip
        method={primary}
        amount={amount}
        reference={data.reference}
        notes={data.notes}
        contact={{ name: data.lenderName, phone: data.lenderPhone, email: data.lenderEmail }}
      />
      <Notice text="Always confirm with the contact above that these payment details are still current before sending funds." />
      {others.length > 0 && (
        <div className="border-t pt-2">
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className="text-[11.5px] font-medium text-primary hover:underline"
          >
            {showOthers ? 'Hide' : `+ Show ${others.length} other method${others.length === 1 ? '' : 's'}`}
          </button>
          {showOthers && (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {others.map((m) => (
                <AlternativeMethodCard key={m.id} method={m} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function fmtAmount(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2 }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

function amountValue(amount: { expected: number; paid: number; currency: string }) {
  const remaining = Math.max(0, amount.expected - amount.paid)
  const isPartial = amount.paid > 0 && remaining > 0
  const isPaid = remaining === 0
  if (isPaid) {
    return (
      <span className="font-mono text-emerald-700 dark:text-emerald-400">
        {fmtAmount(amount.expected, amount.currency)} <span className="text-[10.5px] font-normal">paid in full</span>
      </span>
    )
  }
  if (isPartial) {
    return (
      <span className="font-mono">
        {fmtAmount(remaining, amount.currency)} <span className="text-[10.5px] font-normal text-muted-foreground">remaining of {fmtAmount(amount.expected, amount.currency)}</span>
      </span>
    )
  }
  return <span className="font-mono">{fmtAmount(amount.expected, amount.currency)}</span>
}

function AmountInlineRow({ amount }: { amount: { expected: number; paid: number; currency: string } }) {
  return <DetailRow label="Amount" value={amountValue(amount)} />
}

function Notice({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-[12px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span><strong>Notice:</strong> {text}</span>
    </div>
  )
}

function AlternativeMethodCard({ method }: { method: InvestorPaymentMethod }) {
  const Icon = METHOD_ICON[method.method] ?? METHOD_ICON.OTHER
  const methodLabel = METHOD_LABELS[method.method] ?? method.method
  const isBank = method.method === 'BANK_TRANSFER'
  const isMobile = method.method === 'MOBILE_MONEY'

  return (
    <div className="rounded-md border bg-card p-2.5 text-[12px]">
      <div className="mb-1 flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="font-medium">{method.label || methodLabel}</span>
      </div>
      <div className="space-y-0.5 text-muted-foreground">
        {method.accountName && <p>{method.accountName}</p>}
        {isBank && (method.bankName || method.branchCode) && (
          <p>{method.bankName}{method.branchCode ? ` · Branch ${method.branchCode}` : ''}</p>
        )}
        {isMobile && method.mobileProvider && <p>{method.mobileProvider}</p>}
        {(isBank || isMobile) && method.accountNumber && (
          <p className="font-mono">{maskAccount(method.accountNumber)}</p>
        )}
      </div>
    </div>
  )
}
