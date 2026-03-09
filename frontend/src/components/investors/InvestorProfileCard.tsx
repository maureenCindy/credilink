import { StatusBadge } from '@/components/common/StatusBadge'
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
        <StatusBadge status={investor.status} variant="investor" />
      </div>

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Investor Code" value={investor.investorCode} />
        <Field label="First Name" value={investor.firstName} />
        <Field label="Surname" value={investor.surname} />
        <Field label="National ID" value={investor.nationalId} />
        <Field label="Nationality" value={investor.nationality} />
        <Field label="Date of Birth" value={investor.dateOfBirth} />
      </dl>

      <div className="mt-6 border-t pt-4 text-xs text-muted-foreground">
        Created {new Date(investor.createdAt).toLocaleDateString()}
      </div>
    </div>
  )
}
