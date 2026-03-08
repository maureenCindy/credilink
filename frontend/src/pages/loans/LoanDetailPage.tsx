import { Link, useParams } from 'react-router-dom'
import { useLoan, useRepayments, useActivateLoan } from '@/hooks/useLoans'
import { LoanDetailCard } from '@/components/loans/LoanDetailCard'
import { RepaymentScheduleTable } from '@/components/loans/RepaymentScheduleTable'

export default function LoanDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: loanData, isLoading, isError } = useLoan(id!)
  const { data: repaymentsData, isLoading: repaymentsLoading } = useRepayments(id!)
  const activateLoan = useActivateLoan()

  const loan = loanData?.data
  const repayments = repaymentsData?.data ?? []

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isError || !loan) {
    return (
      <div className="space-y-4">
        <Link
          to="/loans"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <svg className="mr-1 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to Loans
        </Link>
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Failed to load loan details. The loan may not exist.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/loans"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
          >
            <svg className="mr-1 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back to Loans
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            Loan {loan.loanCode}
          </h1>
        </div>

        {loan.status === 'DRAFT' && (
          <button
            onClick={() => activateLoan.mutate(id!)}
            disabled={activateLoan.isPending}
            className="inline-flex h-10 items-center justify-center rounded-md bg-green-600 px-4 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {activateLoan.isPending ? 'Activating...' : 'Activate Loan'}
          </button>
        )}
      </div>

      {activateLoan.isError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {(activateLoan.error as any)?.response?.data?.message ?? 'Failed to activate loan.'}
        </div>
      )}

      {/* Loan detail card */}
      <LoanDetailCard loan={loan} />

      {/* Repayment schedule */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Repayment Schedule</h2>
        {repaymentsLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : (
          <RepaymentScheduleTable repayments={repayments} />
        )}
      </div>
    </div>
  )
}
