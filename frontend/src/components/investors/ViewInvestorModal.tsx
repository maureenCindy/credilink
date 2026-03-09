import { X } from 'lucide-react'
import { StatusBadge } from '@/components/common/StatusBadge'
import type { Investor } from '@/types/investor.types'

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value || '-'}</dd>
    </div>
  )
}

interface ViewInvestorModalProps {
  investor: Investor
  onClose: () => void
}

export function ViewInvestorModal({ investor, onClose }: ViewInvestorModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-lg border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold">
              {investor.firstName} {investor.surname}
            </h2>
            <StatusBadge status={investor.status} variant="investor" />
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 px-6 py-5">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Personal Info</h3>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Investor Code" value={investor.investorCode} />
              <Field label="First Name" value={investor.firstName} />
              <Field label="Surname" value={investor.surname} />
              <Field label="National ID" value={investor.nationalId} />
              <Field label="Nationality" value={investor.nationality} />
              <Field label="Date of Birth" value={investor.dateOfBirth} />
            </dl>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Contact Info</h3>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Email" value={investor.email} />
              <Field label="Phone" value={investor.phone} />
              <Field label="Address" value={investor.physicalAddress} />
            </dl>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Payment Details</h3>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Bank Name" value={investor.bankName} />
              <Field label="Account Number" value={investor.bankAccountNumber} />
              <Field label="Branch Code" value={investor.bankBranchCode} />
              <Field label="Tax ID" value={investor.taxId} />
            </dl>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Preferences</h3>
            <dl className="grid grid-cols-2 gap-4">
              <Field label="Currencies" value={investor.preferredCurrencies.join(', ')} />
              <Field label="Notification Channels" value={investor.preferredChannels.join(', ')} />
            </dl>
          </div>

          <div className="border-t pt-4 text-xs text-muted-foreground">
            Created {new Date(investor.createdAt).toLocaleDateString()}
          </div>
        </div>

        <div className="flex items-center justify-end border-t px-6 py-4">
          <button
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
