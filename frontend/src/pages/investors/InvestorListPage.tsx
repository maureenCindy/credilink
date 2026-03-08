import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useInvestors } from '@/hooks/useInvestors'
import { useTenantStore } from '@/stores/tenant.store'
import type { Investor } from '@/types/investor.types'

export default function InvestorListPage() {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')

  const { data, isLoading } = useInvestors({ page, size: 20, search: search || undefined })
  const usage = useTenantStore((s) => s.usage)
  const canCreate = useTenantStore((s) => s.canCreateInvestor)

  const investors = data?.data ?? []
  const pagination = data?.pagination

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Investors</h1>
          <p className="text-muted-foreground">Manage your investor portfolio</p>
        </div>
        <Link
          to="/investors/new"
          className={`inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 ${
            !canCreate() ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          Add Investor
        </Link>
      </div>

      {/* Plan Limit Banner */}
      {usage && usage.currentInvestors >= usage.maxInvestors && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          You have reached your plan limit of {usage.maxInvestors} investors. Upgrade your
          plan to add more investors.
        </div>
      )}

      {/* Search */}
      <div>
        <input
          type="text"
          placeholder="Search investors by name, email or code..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
          className="flex h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Loading investors...</p>
        </div>
      ) : investors.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <p className="text-lg font-medium">No investors found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search
              ? 'Try adjusting your search query'
              : 'Get started by adding your first investor'}
          </p>
          {!search && (
            <Link
              to="/investors/new"
              className="mt-4 inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Add Investor
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-md border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium">Code</th>
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Email</th>
                  <th className="px-4 py-3 text-left font-medium">Phone</th>
                  <th className="px-4 py-3 text-left font-medium">City</th>
                  <th className="px-4 py-3 text-left font-medium">Country</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {investors.map((investor: Investor) => (
                  <tr key={investor.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs">{investor.investorCode}</td>
                    <td className="px-4 py-3">
                      {investor.firstName} {investor.surname}
                    </td>
                    <td className="px-4 py-3">{investor.email}</td>
                    <td className="px-4 py-3">{investor.phone}</td>
                    <td className="px-4 py-3">{investor.physicalAddress || '-'}</td>
                    <td className="px-4 py-3">{investor.nationality || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/investors/${investor.id}`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {pagination.page + 1} of {pagination.totalPages} ({pagination.totalElements} total)
              </p>
              <div className="flex gap-2">
                <button
                  disabled={pagination.isFirst}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={pagination.isLast}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
