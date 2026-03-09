export type NotificationChannel = 'EMAIL' | 'SMS' | 'WHATSAPP'

export interface Investor {
  id: string
  investorCode: string
  surname: string
  firstName: string
  nationalId?: string
  nationality?: string
  dateOfBirth?: string
  email: string
  phone: string
  physicalAddress?: string
  preferredCurrencies: string[]
  preferredChannels: string[]
  bankName?: string
  bankAccountNumber?: string
  bankBranchCode?: string
  taxId?: string
  status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED'
  createdAt: string
}

export interface NextOfKin {
  id: string
  investorId: string
  fullName: string
  relationship: string
  phone: string
  email?: string
  physicalAddress?: string
}

export interface KycDocument {
  id: string
  investorId: string
  documentType: KycDocumentType
  fileName: string
  filePath: string
  fileSize?: number
  mimeType?: string
  uploadedAt: string
}

export type KycDocumentType = 'NATIONAL_ID' | 'PASSPORT' | 'PROOF_OF_ADDRESS' | 'OTHER'
