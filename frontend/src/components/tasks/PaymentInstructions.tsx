import { cn } from '@/lib/utils'
import { Banknote, Phone, Mail, User, Building2, Smartphone, Coins } from 'lucide-react'
import type { PaymentInstructions as PaymentInstructionsType, InvestorPaymentMethod } from '@/types/task.types'

interface PaymentInstructionsProps {
  data: PaymentInstructionsType
}

const METHOD_CONFIG: Record<string, { icon: typeof Banknote; label: string; color: string }> = {
  BANK_TRANSFER: { icon: Building2, label: 'Bank Transfer', color: 'text-blue-600 dark:text-blue-400' },
  MOBILE_MONEY: { icon: Smartphone, label: 'Mobile Money', color: 'text-green-600 dark:text-green-400' },
  CASH: { icon: Coins, label: 'Cash', color: 'text-amber-600 dark:text-amber-400' },
  OTHER: { icon: Banknote, label: 'Other', color: 'text-muted-foreground' },
}

function maskAccount(value?: string): string {
  if (!value || value.length <= 4) return value ?? ''
  return '*'.repeat(value.length - 4) + value.slice(-4)
}

function PaymentMethodCard({ method }: { method: InvestorPaymentMethod }) {
  const config = METHOD_CONFIG[method.method] ?? METHOD_CONFIG.OTHER
  const Icon = config.icon

  return (
    <div className={cn(
      'rounded-lg border p-3',
      method.isDefault && 'border-primary/40 bg-primary/5'
    )}>
      <div className="flex items-center gap-2">
        <Icon className={cn('h-4 w-4', config.color)} />
        <span className="text-sm font-medium">{method.label}</span>
        {method.isDefault && (
          <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
            Default
          </span>
        )}
      </div>

      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        {method.accountName && (
          <div className="flex items-center gap-1.5">
            <User className="h-3 w-3" />
            <span>{method.accountName}</span>
          </div>
        )}
        {method.bankName && (
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3 w-3" />
            <span>{method.bankName}{method.branchCode ? ` (${method.branchCode})` : ''}</span>
          </div>
        )}
        {method.mobileProvider && (
          <div className="flex items-center gap-1.5">
            <Smartphone className="h-3 w-3" />
            <span>{method.mobileProvider}</span>
          </div>
        )}
        {method.accountNumber && (
          <div className="flex items-center gap-1.5">
            <Banknote className="h-3 w-3" />
            <span className="font-mono">{maskAccount(method.accountNumber)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function PaymentInstructions({ data }: PaymentInstructionsProps) {
  return (
    <div className="space-y-4">
      {/* Investor contact */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Investor Contact</p>
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            {data.investorName}
          </span>
          {data.investorPhone && (
            <a href={`tel:${data.investorPhone}`} className="flex items-center gap-1.5 text-primary hover:underline">
              <Phone className="h-3.5 w-3.5" />
              {data.investorPhone}
            </a>
          )}
          {data.investorEmail && (
            <a href={`mailto:${data.investorEmail}`} className="flex items-center gap-1.5 text-primary hover:underline">
              <Mail className="h-3.5 w-3.5" />
              {data.investorEmail}
            </a>
          )}
        </div>
      </div>

      {/* Payment methods */}
      {data.paymentMethods.length === 0 ? (
        <p className="text-xs text-muted-foreground">No payment methods on file</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {data.paymentMethods.map((pm) => (
            <PaymentMethodCard key={pm.id} method={pm} />
          ))}
        </div>
      )}
    </div>
  )
}
