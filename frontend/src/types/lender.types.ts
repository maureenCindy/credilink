export type NotificationChannel = 'EMAIL' | 'SMS' | 'WHATSAPP'

export type LenderType = 'INDIVIDUAL' | 'CORPORATE'

export interface Lender {
  id: string
  lenderCode: string
  lenderType: LenderType
  surname: string
  firstName: string
  companyName?: string
  idNumber?: string
  email?: string
  phone?: string
  address?: string
  preferredCurrency?: string
  notificationChannel?: string
  status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED'
  createdAt: string
}

export interface NextOfKin {
  id: string
  lenderId: string
  fullName: string
  relationship: string
  phone: string
  email?: string
  physicalAddress?: string
}

export interface KycDocument {
  id: string
  lenderId: string
  documentType: KycDocumentType
  fileName: string
  filePath: string
  fileSize?: number
  mimeType?: string
  uploadedAt: string
}

export type KycDocumentType = 'NATIONAL_ID' | 'PASSPORT' | 'PROOF_OF_ADDRESS' | 'OTHER'

export interface LenderLoanSummary {
  id: string
  loanCode: string
  status: string
  currency: string
  principalAmount: string
  interestRate: string
  maturityDate: string
  monthlyRepayment?: string
  totalPeriods: number
  periodsCompleted: number
  periodsRemaining: number
  totalRepaid: string
  outstandingBalance: string
  createdAt: string
}
