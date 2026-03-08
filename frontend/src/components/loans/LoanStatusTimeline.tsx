import type { LoanStatus } from '@/types/loan.types'

const TIMELINE_STEPS: { status: LoanStatus; label: string }[] = [
  { status: 'DRAFT', label: 'Draft' },
  { status: 'ACTIVE', label: 'Active' },
  { status: 'CLOSED', label: 'Closed' },
]

const STATUS_ORDER: Record<string, number> = {
  DRAFT: 0,
  ACTIVE: 1,
  MATURED: 2,
  CLOSED: 2,
  DEFAULTED: 1,
  RESTRUCTURED: 1,
}

interface LoanStatusTimelineProps {
  currentStatus: LoanStatus
}

export function LoanStatusTimeline({ currentStatus }: LoanStatusTimelineProps) {
  const currentIndex = STATUS_ORDER[currentStatus] ?? 0
  const isTerminal = currentStatus === 'DEFAULTED' || currentStatus === 'RESTRUCTURED'

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        {TIMELINE_STEPS.map((step, index) => {
          const isCompleted = index < currentIndex
          const isCurrent = index === currentIndex && !isTerminal
          const isActive = isCompleted || isCurrent

          return (
            <div key={step.status} className="flex flex-1 items-center">
              {/* Step circle */}
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-medium transition-colors ${
                    isCompleted
                      ? 'border-primary bg-primary text-primary-foreground'
                      : isCurrent
                        ? 'border-primary bg-background text-primary'
                        : 'border-muted-foreground/30 bg-background text-muted-foreground/50'
                  }`}
                >
                  {isCompleted ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    index + 1
                  )}
                </div>
                <span
                  className={`mt-1 text-xs ${
                    isActive ? 'font-medium text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {step.label}
                </span>
              </div>

              {/* Connector line */}
              {index < TIMELINE_STEPS.length - 1 && (
                <div
                  className={`mx-2 h-0.5 flex-1 ${
                    isCompleted ? 'bg-primary' : 'bg-muted-foreground/20'
                  }`}
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Terminal status banner */}
      {isTerminal && (
        <div
          className={`mt-2 rounded-md px-3 py-2 text-center text-xs font-medium ${
            currentStatus === 'DEFAULTED'
              ? 'bg-red-100 text-red-700'
              : 'bg-amber-100 text-amber-700'
          }`}
        >
          This loan has been {currentStatus.toLowerCase()}.
        </div>
      )}
    </div>
  )
}
