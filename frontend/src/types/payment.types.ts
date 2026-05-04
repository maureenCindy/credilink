export type PaymentStatus = 'RECORDED' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'DISPUTED'

export interface PaymentAllocation {
  repaymentScheduleId: string
  amount: string
  periodNumber?: number
}
export type PaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'MOBILE_MONEY' | 'OTHER'

export interface Payment {
  id: string
  repaymentScheduleId: string
  loanId: string
  loanCode?: string
  lenderName?: string
  periodNumber?: number
  amount: number | string
  currency: string
  exchangeRate?: number | string
  paymentMethod?: PaymentMethod
  paymentReference?: string
  paymentDate: string
  proofOfPaymentPath?: string
  status: PaymentStatus
  approvedBy?: string
  approvedAt?: string
  rejectionReason?: string
  recordedBy: string
  recordedByName?: string
  allocations?: PaymentAllocation[]
  createdAt: string
}

export interface FinanceDashboard {
  pendingApprovals: number
  approvedThisMonth: number
  rejectedThisMonth: number
  totalCollectedThisMonth: number
  totalOutstanding: number
  recentPayments: Payment[]
}
