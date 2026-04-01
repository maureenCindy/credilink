import type { Loan } from './loan.types'

// ── Unified Dashboard ──

export interface UnifiedDashboard {
  userName: string
  metrics: DashboardMetrics
  needsAttention: NeedsAttention
  upcoming: UpcomingSection
  recentActivity: ActivityEntry[]
  lenders: LenderSummary[]
  calendarEvents: DashboardCalEvent[]
}

export interface DashboardMetrics {
  totalOutstanding: number
  dueThisMonth: number
  overdueAmount: number
  overdueCount: number
  repaidThisMonth: number
  activeLoans: number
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

export interface DashboardCalEvent {
  date: string
  type: string
  label: string
  taskId: string | null
  status: string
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

export interface LoanOfficerDashboard {
  myActiveLoans: number
  myTotalLoans: number
  myOverdueLoans: number
  myCollectionRate: number
  recentLoans: Loan[]
}

// ── Staff Dashboard ──

export interface StaffDashboard {
  tasks: StaffTaskSection | null
  loans: StaffLoanSection | null
  repayments: StaffRepaymentSection | null
  lenders: StaffLenderSection | null
}

export interface StaffTaskSection {
  myOpen: number
  myInProgress: number
  myOverdue: number
  dueSoon: number
  completedThisWeek: number
  claimableCount: number
  upcomingTasks: StaffTaskItem[]
}

export interface StaffTaskItem {
  id: string
  title: string
  status: string
  priority: string
  dueDate: string | null
  category: string | null
}

export interface StaffLoanSection {
  myActiveLoans: number
  myTotalLoans: number
  recentLoans: Loan[]
}

export interface StaffRepaymentSection {
  overdueCount: number
  overdueAmount: number
  dueThisWeek: number
  dueThisWeekAmount: number
}

export interface StaffLenderSection {
  totalInvestors: number
}

// ── Calendar ──

export type CalendarEventType = 'TASK' | 'REPAYMENT' | 'MATURITY' | 'OVERDUE_ALERT'

export interface CalendarEvent {
  id: string
  date: string
  type: CalendarEventType
  title: string
  category?: 'DOCUMENT' | 'REPAYMENT' | 'CUSTOM'
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  status: string
  loanCode?: string
  amount?: number
  currency?: string
  isOverdue: boolean
  alertAge?: number
}

export interface CalendarResponseWrapper {
  events: Record<string, CalendarEvent[]>
}

export type CalendarResponse = Record<string, CalendarEvent[]>
