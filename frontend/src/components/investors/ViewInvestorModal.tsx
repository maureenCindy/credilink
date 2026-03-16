import { X, Building2, Smartphone, Banknote, Wallet, Mail, Phone, MapPin, User, CreditCard, Bell, Shield } from 'lucide-react'
import { StatusBadge } from '@/components/common/StatusBadge'
import { useNextOfKin, usePaymentMethods } from '@/hooks/useInvestors'
import { PAYMENT_METHODS } from '@/components/investors/InvestorForm'
import type { Investor } from '@/types/investor.types'

const methodIcons: Record<string, typeof Building2> = {
  BANK_TRANSFER: Building2,
  MOBILE_MONEY: Smartphone,
  CASH: Banknote,
  OTHER: Wallet,
}

interface ViewInvestorModalProps {
  investor: Investor
  onClose: () => void
}

export function ViewInvestorModal({ investor, onClose }: ViewInvestorModalProps) {
  const { data: nokData, isLoading: nokLoading } = useNextOfKin(investor.id)
  const { data: methodsData, isLoading: methodsLoading } = usePaymentMethods(investor.id)

  const nextOfKin = nokData?.data ?? null
  const methods = methodsData?.data ?? []

  const methodLabel = (val: string) => PAYMENT_METHODS.find((m) => m.value === val)?.label ?? val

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
        <div className="relative overflow-hidden rounded-t-xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary text-lg font-bold">
                {investor.firstName?.charAt(0)}{investor.surname?.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold tracking-tight">
                    {investor.firstName} {investor.surname}
                  </h2>
                  <StatusBadge status={investor.status} variant="investor" />
                </div>
                <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="font-mono">{investor.investorCode}</span>
                  {investor.nationalId && (
                    <>
                      <span className="text-border">|</span>
                      <span>ID: {investor.nationalId}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-background/80 hover:text-foreground transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Contact + Preferences row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Contact Info */}
            <div className="rounded-lg border p-4">
              <div className="mb-3 flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">Contact</h3>
              </div>
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-sm">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <a href={`mailto:${investor.email}`} className="text-primary hover:underline truncate">
                    {investor.email}
                  </a>
                </div>
                <div className="flex items-center gap-2.5 text-sm">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <a href={`tel:${investor.phone}`} className="text-primary hover:underline">
                    {investor.phone}
                  </a>
                </div>
                {investor.physicalAddress && (
                  <div className="flex items-start gap-2.5 text-sm">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-foreground">{investor.physicalAddress}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Preferences */}
            <div className="rounded-lg border p-4">
              <div className="mb-3 flex items-center gap-2">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">Preferences</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">Currencies</p>
                  <div className="flex flex-wrap gap-1.5">
                    {investor.preferredCurrencies?.length > 0 ? (
                      investor.preferredCurrencies.map((c) => (
                        <span
                          key={c}
                          className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                        >
                          {c}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">Notifications</p>
                  <div className="flex flex-wrap gap-1.5">
                    {investor.preferredChannels?.length > 0 ? (
                      investor.preferredChannels.map((ch) => (
                        <span
                          key={ch}
                          className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground"
                        >
                          {ch}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </div>
                </div>
                {investor.taxId && (
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">Tax ID</p>
                    <p className="text-sm font-medium font-mono">{investor.taxId}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="rounded-lg border p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold">Payment Methods</h3>
              </div>
              {methods.length > 0 && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {methods.length}
                </span>
              )}
            </div>
            {methodsLoading ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[1, 2].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            ) : methods.length === 0 ? (
              <div className="rounded-lg border border-dashed py-6 text-center">
                <CreditCard className="mx-auto h-6 w-6 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">No payment methods on file</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {methods.map((pm) => {
                  const Icon = methodIcons[pm.method] ?? Wallet
                  return (
                    <div
                      key={pm.id}
                      className={`rounded-lg border p-3 transition-colors ${
                        pm.isDefault ? 'border-primary/30 bg-primary/5' : 'hover:bg-muted/30'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium truncate">{pm.label}</span>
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
                            <div className="mt-1.5 text-xs text-muted-foreground">
                              {pm.bankName && <span>{pm.bankName}{pm.branchCode ? ` (${pm.branchCode})` : ''}</span>}
                              {pm.mobileProvider && <span>{pm.mobileProvider}</span>}
                              {pm.accountNumber && (
                                <span className="ml-1 font-mono">
                                  ····{pm.accountNumber.slice(-4)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Next of Kin */}
          <div className="rounded-lg border p-4">
            <div className="mb-3 flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold">Next of Kin</h3>
            </div>
            {nokLoading ? (
              <div className="h-16 animate-pulse rounded-lg bg-muted" />
            ) : nextOfKin ? (
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{nextOfKin.fullName}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                      {nextOfKin.relationship}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3" />
                      <a href={`tel:${nextOfKin.phone}`} className="text-primary hover:underline">
                        {nextOfKin.phone}
                      </a>
                    </div>
                    {nextOfKin.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3 w-3" />
                        <a href={`mailto:${nextOfKin.email}`} className="text-primary hover:underline">
                          {nextOfKin.email}
                        </a>
                      </div>
                    )}
                    {nextOfKin.physicalAddress && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3 w-3" />
                        <span>{nextOfKin.physicalAddress}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed py-4 text-center">
                <User className="mx-auto h-5 w-5 text-muted-foreground/50" />
                <p className="mt-1.5 text-sm text-muted-foreground">No next of kin on file</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t px-6 py-3">
          <p className="text-xs text-muted-foreground">
            Created {new Date(investor.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
          <button
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
