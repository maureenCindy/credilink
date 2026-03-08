import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLoans } from '@/hooks/useLoans'
import { useTenantStore } from '@/stores/tenant.store'


const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'DEFAULTED', label: 'Defaulted' },
  { value: 'MATURED', label: 'Matured' },
]

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  ACTIVE: 'bg-green-100 text-green-700',
  MATURED: 'bg-blue-100 text-blue-700',
  DEFAULTED: 'bg-red-100 text-red-700',
  CLOSED: 'bg-gray-100 text-gray-700',
  RESTRUCTURED: 'bg-amber-100 text-amber-700',
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

function formatInterestModel(model: string) {
  const labels: Record<string, string> = {
    COMPOUNDED_BULLET: 'Compounded Bullet',
    NON_COMPOUND_MONTHLY: 'Non-Compound Monthly',
    NON_COMPOUND_BULLET: 'Non-Compound Bullet',
  }
  return labels[model] ?? model
}

export default function LoanListPage() {
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(0)
  const pageSize = 10

  const { data, isLoading, isError } = useLoans({
    page,
    size: pageSize,
    status: statusFilter || undefined,
  })

  const usage = useTenantStore((s) => s.usage)
  const canCreateLoan = useTenantStore((s) => s.canCreateLoan)

  const loans = data?.data ?? []
  const pagination = data?.pagination

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Loans</h1>
          <p className="text-muted-foreground">
            Manage and track all loan records.
          </p>
        </div>
        <Link
          to="/loans/new"
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          Create Loan
        </Link>
      </div>

      {/* Plan limit banner */}
      {usage && !canCreateLoan() && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You have reached your plan limit of {usage.maxLoans} loans. Upgrade
          your plan to create more.
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-4">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(0)
          }}
          className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      )}

      {/* Error state */}
      {isError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Failed to load loans. Please try again.
        </div>
      )}

      {/* Table */}
      {!isLoading && !isError && (
        <>
          {loans.length === 0 ? (
            <div className="rounded-lg border bg-card p-12 text-center">
              <p className="text-lg font-medium">No loans found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {statusFilter
                  ? 'Try adjusting your filters.'
                  : 'Create your first loan to get started.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      Loan Code
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      Investor
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                      Principal
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                      Interest Rate
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      Interest Model
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                      Duration
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan) => (
                    <tr
                      key={loan.id}
                      className="border-b last:border-0 hover:bg-muted/30"
                    >
                      <td className="px-4 py-3 font-medium">{loan.loanCode}</td>
                      <td className="px-4 py-3">{loan.investorName}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(loan.principalAmount, loan.currency)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {loan.interestRate}%
                      </td>
                      <td className="px-4 py-3">
                        {formatInterestModel(loan.interestModel)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[loan.status] ?? 'bg-gray-100 text-gray-700'}`}
                        >
                          {loan.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {loan.tenorMonths
                          ? `${loan.tenorMonths}mo`
                          : `${loan.repaymentPeriods}p`}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/loans/${loan.id}`}
                          className="text-primary hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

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
                  className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={pagination.isLast}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex h-9 items-center rounded-md border border-input px-3 text-sm font-medium hover:bg-accent disabled:opacity-50"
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
