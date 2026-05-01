// ── Unified Dashboard ──

export interface UnifiedDashboard {
  userName: string
  metrics: DashboardMetrics
  needsAttention: NeedsAttention
  upcoming: UpcomingSection
  recentActivity: ActivityEntry[]
  lenders: LenderSummary[]
  /** Tasks + loan maturity + repayment due dates within today..today+14, plus any overdue. */
  upcomingEvents: UpcomingEvent[]
}

export interface DashboardMetrics {
  totalOutstanding: number
  /** Sum of expected amount for active schedule rows due in the next 7 days. Null when caller lacks repayments visibility. */
  dueThisWeek: number | null
  /**
   * Outstanding scheduled amount for this calendar month. Null when caller lacks repayments visibility.
   */
  dueThisMonth: number | null
  /** Original scheduled amount for this calendar month. Null when caller lacks repayments visibility. */
  dueThisMonthOriginal: number | null
  overdueAmount: number | null
  overdueCount: number | null
  repaidThisMonth: number
  /** Active loans whose maturityDate falls between today and the end of the current month. Null when caller lacks loans:View List. */
  loansMaturingThisMonth: number | null
  activeLoans: number
  draftLoans: number
  totalLoans: number
  repaymentRate: number
  tasks: TaskCounts
  pendingVerifications: number
  totalLenders: number
  loansAwaitingAction: number
}

export interface TaskCounts {
  overdue: number
  open: number
  upcoming: number
  inProgress: number
  total: number
}

export interface NeedsAttention {
  overdueRepayments: AttentionItem[]
  overdueTasks: AttentionTask[]
  pendingVerificationPayments: AttentionPayment[]
  loansAwaitingAction: AttentionLoan[]
}

export interface AttentionItem {
  scheduleId: string
  loanCode: string
  lenderName: string
  amount: number
  currency: string
  dueDate: string
  daysOverdue: number
}

export interface AttentionTask {
  taskId: string
  title: string
  dueDate: string | null
  priority: string | null
  category: string | null
  daysOverdue: number | null
}

export interface AttentionPayment {
  paymentId: string
  loanCode: string
  lenderName: string
  amount: number
  currency: string
  paymentDate: string | null
  method: string | null
}

export interface AttentionLoan {
  loanId: string
  loanCode: string
  lenderName: string
  status: string
  principal: number
  currency: string
}

export interface UpcomingSection {
  repayments: UpcomingPayment[]
  tasks: UpcomingTask[]
  inProgressTasks: UpcomingTask[]
  maturingLoans: MaturingLoan[]
}

export interface UpcomingPayment {
  id: string
  loanCode: string
  lenderName: string
  amount: number
  currency: string
  dueDate: string
  status: string
}

export interface UpcomingTask {
  id: string
  title: string
  dueDate: string | null
  priority: string | null
  status: string
  category: string | null
}

export interface MaturingLoan {
  loanId: string
  loanCode: string
  lenderName: string
  maturityDate: string
  maturityAmount: number | null
  currency: string
  daysRemaining: number
}

export interface LenderSummary {
  id: string
  name: string
  initials: string
  activeLoans: number
  totalOutstanding: number
  currency: string
}

/**
 * Unified entry on the "Upcoming" timeline. Three kinds — TASK, LOAN_MATURITY, REPAYMENT —
 * each shipped only when the caller has visibility for that entity. Status (OVERDUE | UPCOMING |
 * IN_PROGRESS) is the visual band, computed server-side using the portfolio's timezone.
 */
export interface UpcomingEvent {
  date: string
  kind: 'TASK' | 'LOAN_MATURITY' | 'REPAYMENT'
  status: 'OVERDUE' | 'UPCOMING' | 'IN_PROGRESS'
  label: string
  taskId: string | null
  loanId: string | null
  scheduleId: string | null
  amount: number | null
  currency: string | null
}

export interface ActivityEntry {
  timestamp: string
  action: string
  description: string
  entityType: string | null
}

// ── Legacy types kept for existing admin dashboard components ──

export interface AdminDashboard {
  kpis: DashboardKpis
  cashFlowForecast: ForecastBand[]
  maturingSoon: MaturityBand[]
  statusBreakdown: StatusSegment[]
  interestModelMix: ModelSegment[]
  overdueSeverity: OverdueLoan[]
  investorConcentration: InvestorExposure[]
  collectionRate: CollectionRateMetric
  totalInterestCost: InterestCostMetric
  renewalCandidates: RenewalCandidate[]
  healthScore: HealthScoreMetric
  portfolioTiming: PortfolioTimingMetric
}

export interface DashboardKpis {
  overdueAmount: number
  overdueCount: number
  dueThisMonth: number
  dueThisMonthCount: number
  totalPrincipal: number
  activeLoanCount: number
  investorCount: number
  blendedEffectiveRate: number
}

export interface ForecastBand {
  label: string
  amount: number
  count: number
  bulletMaturities: BulletMaturity[]
}

export interface BulletMaturity {
  loanCode: string
  maturityAmount: number
}

export interface MaturityBand {
  label: string
  loans: MaturityLoan[]
}

export interface MaturityLoan {
  loanCode: string
  investorName: string
  maturityAmount: number
  daysRemaining: number
  isBullet: boolean
}

export interface StatusSegment {
  status: string
  loanCount: number
  principalTotal: number
  percentage: number
}

export interface ModelSegment {
  model: string
  loanCount: number
  principalTotal: number
  percentage: number
}

export interface OverdueLoan {
  loanCode: string
  interestModel: string
  maturityAmount: number
  daysOverdue: number
  severity: 'WARNING' | 'DANGER' | 'ESCALATE'
}

export interface InvestorExposure {
  investorName: string
  principalTotal: number
  percentage: number
}

export interface CollectionRateMetric {
  rate: number | null
  activated: boolean
}

export interface InterestCostMetric {
  totalInterest: number
  interestAccrued: number | null
  interestRemaining: number | null
  activated: boolean
}

export interface RenewalCandidate {
  loanCode: string
  investorName: string
  principalAmount: number
  daysToMaturity: number
  collectionRate: number | null
}

export interface HealthScoreMetric {
  score: number
  label: string
  concerns: string[]
  components: HealthScoreComponents
}

export interface HealthScoreComponents {
  collectionRateScore: number
  overdueRepaymentScore: number
  diversificationScore: number
  taskCompletionScore: number
}

export interface PortfolioTimingMetric {
  weightedAvgDaysRun: number
  weightedAvgDaysToMaturity: number
  oldestDisbursement: string | null
  nearestMaturity: string | null
  activeLoanCount: number
}

