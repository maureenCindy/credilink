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

/**
 * Maps NextOfKin entity field names to the IAM field-tier permission keys configured under
 * the `lenders` resource. The backend's PermissionRegistry exposes NoK fields under the
 * `lenders` resource using `nok*` prefixes (e.g. `nokName`, `nokAddress`) rather than the
 * entity's literal names (`fullName`, `physicalAddress`). Use this map when calling
 * `useFieldVisibility('lenders', NOK_FIELD_TO_IAM[entityField])` so consumers stay in sync
 * if either side ever renames.
 */
export const NOK_FIELD_TO_IAM = {
  fullName: 'nokName',
  phone: 'nokPhone',
  email: 'nokEmail',
  relationship: 'nokRelationship',
  physicalAddress: 'nokAddress',
} as const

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
  nextPaymentAmount?: string
  nextPaymentDate?: string
  createdAt: string
}
