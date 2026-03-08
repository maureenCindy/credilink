import { useParams, Link } from 'react-router-dom'
import { useInvestor, useNextOfKin } from '@/hooks/useInvestors'
import { InvestorProfileCard } from '@/components/investors/InvestorProfileCard'
import type { NextOfKin } from '@/types/investor.types'

function NextOfKinCard({ nextOfKin }: { nextOfKin: NextOfKin }) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <h2 className="mb-4 text-lg font-semibold">Next of Kin</h2>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1">
          <dt className="text-sm text-muted-foreground">Full Name</dt>
          <dd className="text-sm font-medium">{nextOfKin.fullName}</dd>
        </div>
        <div className="space-y-1">
          <dt className="text-sm text-muted-foreground">Relationship</dt>
          <dd className="text-sm font-medium">{nextOfKin.relationship}</dd>
        </div>
        <div className="space-y-1">
          <dt className="text-sm text-muted-foreground">Phone</dt>
          <dd className="text-sm font-medium">{nextOfKin.phone}</dd>
        </div>
        {nextOfKin.email && (
          <div className="space-y-1">
            <dt className="text-sm text-muted-foreground">Email</dt>
            <dd className="text-sm font-medium">{nextOfKin.email}</dd>
          </div>
        )}
        {nextOfKin.physicalAddress && (
          <div className="space-y-1">
            <dt className="text-sm text-muted-foreground">Physical Address</dt>
            <dd className="text-sm font-medium">{nextOfKin.physicalAddress}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}

export default function InvestorDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: investorData, isLoading: investorLoading } = useInvestor(id!)
  const { data: nokData, isLoading: nokLoading } = useNextOfKin(id!)

  const investor = investorData?.data
  const nextOfKin = nokData?.data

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
        <Link
          to="/investors"
          className="mt-4 text-sm font-medium text-primary hover:underline"
        >
          Back to investors
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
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

      {/* Investor Profile */}
      <InvestorProfileCard investor={investor} />

      {/* Next of Kin */}
      {nokLoading ? (
        <div className="rounded-lg border bg-card p-6">
          <p className="text-muted-foreground">Loading next of kin...</p>
        </div>
      ) : nextOfKin ? (
        <NextOfKinCard nextOfKin={nextOfKin} />
      ) : (
        <div className="rounded-lg border border-dashed bg-card p-6 text-center">
          <p className="text-muted-foreground">No next of kin information on file</p>
        </div>
      )}
    </div>
  )
}
