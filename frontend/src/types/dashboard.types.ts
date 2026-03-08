import type { Loan } from './loan.types'

export interface AdminDashboard {
  totalInvestors: number
  totalActiveLoans: number
  totalPortfolioValue: number
  totalRepaymentsDue: number
  overdueLoans: number
  collectionRate: number
  recentLoans: Loan[]
}

export interface LoanOfficerDashboard {
  myActiveLoans: number
  myTotalLoans: number
  myOverdueLoans: number
  myCollectionRate: number
  recentLoans: Loan[]
}
