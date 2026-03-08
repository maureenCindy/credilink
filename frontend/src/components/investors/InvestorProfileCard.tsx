import type { Investor } from '@/types/investor.types'

interface InvestorProfileCardProps {
  investor: Investor
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value || '-'}</dd>
    </div>
  )
}

export function InvestorProfileCard({ investor }: InvestorProfileCardProps) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Investor Profile</h2>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            investor.isActive
              ? 'bg-green-100 text-green-800'
              : 'bg-red-100 text-red-800'
          }`}
        >
          {investor.isActive ? 'Active' : 'Inactive'}
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Investor Code" value={investor.investorCode} />
        <Field label="First Name" value={investor.firstName} />
        <Field label="Surname" value={investor.surname} />
        <Field label="Email" value={investor.email} />
        <Field label="Phone" value={investor.phone} />
        <Field label="National ID" value={investor.nationalId} />
        <Field label="Nationality" value={investor.nationality} />
        <Field label="Date of Birth" value={investor.dateOfBirth} />
        <Field label="Physical Address" value={investor.physicalAddress} />
        <Field label="Preferred Currency" value={investor.preferredCurrency} />
        <Field label="Preferred Channel" value={investor.preferredChannel} />
      </dl>

      {(investor.bankName || investor.bankAccountNumber || investor.bankBranchCode) && (
        <div className="mt-6 border-t pt-4">
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            Banking Details
          </h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Bank Name" value={investor.bankName} />
            <Field label="Account Number" value={investor.bankAccountNumber} />
            <Field label="Branch Code" value={investor.bankBranchCode} />
          </dl>
        </div>
      )}

      {investor.taxId && (
        <div className="mt-6 border-t pt-4">
          <dl>
            <Field label="Tax ID / KRA PIN" value={investor.taxId} />
          </dl>
        </div>
      )}

      <div className="mt-6 border-t pt-4 text-xs text-muted-foreground">
        Created {new Date(investor.createdAt).toLocaleDateString()}
      </div>
    </div>
  )
}
