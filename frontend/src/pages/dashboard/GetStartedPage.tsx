import { useState, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { Users, Landmark, CheckCircle2, ArrowRight, Rocket, X, PlayCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'

const InvestorOnboardingPage = lazy(() => import('@/pages/investors/InvestorOnboardingPage'))
const CreateLoanPage = lazy(() => import('@/pages/loans/CreateLoanPage'))

interface Props {
  hasInvestors: boolean
  hasLoans: boolean
  hasActiveLoans: boolean
}

export default function GetStartedPage({ hasInvestors, hasLoans, hasActiveLoans }: Props) {
  const user = useAuthStore((s) => s.user)
  const tenant = useAuthStore((s) => s.tenant)
  const navigate = useNavigate()
  const [showInvestorModal, setShowInvestorModal] = useState(false)
  const [showLoanModal, setShowLoanModal] = useState(false)

  const steps = [
    {
      key: 'investors',
      number: 1,
      title: 'Add your first investor',
      description: 'Create an investor profile with their details. You need at least one investor before you can create a loan.',
      done: hasInvestors,
      action: () => setShowInvestorModal(true),
      actionLabel: 'Add Investor',
      icon: Users,
    },
    {
      key: 'loans',
      number: 2,
      title: 'Create your first loan',
      description: 'Set up a loan agreement with terms, interest rate, and repayment schedule.',
      done: hasLoans,
      disabled: !hasInvestors,
      action: () => setShowLoanModal(true),
      actionLabel: 'Create Loan',
      icon: Landmark,
    },
    {
      key: 'activate',
      number: 3,
      title: 'Activate a loan',
      description: 'New loans start in Draft status. Review the loan details and change the status to Active to unlock your dashboard metrics.',
      done: hasActiveLoans,
      disabled: !hasLoans,
      action: () => navigate('/loans'),
      actionLabel: 'Go to Loans',
      icon: PlayCircle,
    },
  ]

  const completedCount = steps.filter((s) => s.done).length

  return (
    <>
      <div className="flex flex-col items-center px-4 py-12">
        <div className="w-full max-w-lg">
          {/* Header */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <Rocket className="h-7 w-7 text-primary" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Welcome to {tenant?.name ?? 'your workspace'}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Hi {user?.firstName}, complete these steps to unlock your dashboard.
            </p>
          </div>

          {/* Progress */}
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>{completedCount} of {steps.length} steps complete</span>
              <span>{Math.round((completedCount / steps.length) * 100)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${(completedCount / steps.length) * 100}%` }}
              />
            </div>
          </div>

          {/* Step cards */}
          <div className="space-y-3">
            {steps.map((step) => (
              <div
                key={step.key}
                className={cn(
                  'rounded-lg border bg-card p-5 transition-colors',
                  step.done && 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/30',
                  step.disabled && !step.done && 'opacity-50'
                )}
              >
                <div className="flex items-start gap-4">
                  {/* Status indicator */}
                  <div className="mt-0.5 shrink-0">
                    {step.done ? (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500">
                        <CheckCircle2 className="h-5 w-5 text-white" />
                      </div>
                    ) : (
                      <div className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold',
                        step.disabled
                          ? 'border-muted-foreground/30 text-muted-foreground/30'
                          : 'border-primary text-primary'
                      )}>
                        {step.number}
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <step.icon className={cn(
                        'h-4 w-4 shrink-0',
                        step.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
                      )} />
                      <h3 className={cn(
                        'text-sm font-semibold',
                        step.done && 'text-emerald-700 dark:text-emerald-300'
                      )}>
                        {step.title}
                        {step.done && <span className="ml-2 text-xs font-normal text-emerald-600 dark:text-emerald-400">Complete</span>}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{step.description}</p>

                    {!step.done && (
                      <button
                        onClick={step.action}
                        disabled={step.disabled}
                        className={cn(
                          'mt-3 inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors',
                          step.disabled
                            ? 'cursor-not-allowed bg-muted text-muted-foreground'
                            : 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90'
                        )}
                      >
                        {step.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Help text */}
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Once all steps are complete, your dashboard metrics will be available.
          </p>
        </div>
      </div>

      {/* Investor Onboarding Modal */}
      {showInvestorModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-12 backdrop-blur-sm">
          <div className="relative w-full max-w-5xl rounded-xl border bg-background shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowInvestorModal(false)}
              className="absolute right-4 top-4 z-10 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="p-6">
              <Suspense fallback={
                <div className="flex items-center justify-center py-20">
                  <LoadingSpinner size="lg" />
                </div>
              }>
                <InvestorOnboardingPage onComplete={() => setShowInvestorModal(false)} />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Create Loan Modal */}
      {showLoanModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-12 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-xl border bg-background shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowLoanModal(false)}
              className="absolute right-4 top-4 z-10 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="p-6">
              <h2 className="mb-4 text-xl font-bold tracking-tight">Create Loan</h2>
              <p className="mb-6 text-sm text-muted-foreground">
                Set up a new loan record with investor and repayment details.
              </p>
              <Suspense fallback={
                <div className="flex items-center justify-center py-20">
                  <LoadingSpinner size="lg" />
                </div>
              }>
                <CreateLoanPage onComplete={() => setShowLoanModal(false)} />
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
