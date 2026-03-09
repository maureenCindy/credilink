import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { createLoanSchema, type CreateLoanFormData } from '@/schemas/loan.schema'
import { useCreateLoan } from '@/hooks/useLoans'
import { useInvestors } from '@/hooks/useInvestors'
import { LoanForm } from '@/components/loans/LoanForm'

export default function CreateLoanPage() {
  const createLoan = useCreateLoan()
  const { data: investorsData, isLoading: investorsLoading } = useInvestors({ size: 100 })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateLoanFormData>({
    resolver: zodResolver(createLoanSchema),
    defaultValues: {
      currency: 'KES',
    },
  })

  const onSubmit = (data: CreateLoanFormData) => {
    createLoan.mutate(data)
  }

  return (
    <div className="space-y-6">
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
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Create Loan</h1>
        <p className="text-muted-foreground">
          Set up a new loan record with investor and repayment details.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-6">
        <div className="rounded-lg border bg-card p-6">
          <LoanForm
            register={register}
            errors={errors}
            investors={investorsData?.data}
            investorsLoading={investorsLoading}
          />
        </div>

        {createLoan.isError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {(createLoan.error as any)?.response?.data?.message ?? 'Failed to create loan. Please try again.'}
          </div>
        )}

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={createLoan.isPending}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {createLoan.isPending ? 'Creating...' : 'Create Loan'}
          </button>
          <Link
            to="/loans"
            className="inline-flex h-10 items-center justify-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
