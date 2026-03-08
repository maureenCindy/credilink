export type PaymentStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'
export type PaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'MOBILE_MONEY' | 'OTHER'

export interface Payment {
  id: string
  repaymentScheduleId: string
  loanId: string
  amount: number
  currency: string
  exchangeRate?: number
  paymentMethod?: PaymentMethod
  paymentReference?: string
  paymentDate: string
  proofOfPaymentPath?: string
  status: PaymentStatus
  approvedBy?: string
  approvedAt?: string
  rejectionReason?: string
  recordedBy: string
  createdAt: string
}
