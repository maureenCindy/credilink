export type KycDocumentType = 'NATIONAL_ID' | 'PASSPORT' | 'PROOF_OF_ADDRESS' | 'OTHER'
export type LoanDocumentType = 'AGREEMENT' | 'GENERATED_AGREEMENT' | 'SIGNED_AGREEMENT' | 'DISBURSEMENT_PROOF' | 'CORRESPONDENCE' | 'AMENDMENT'

export interface KycDocumentResponse {
  id: string
  investorId: string
  documentType: KycDocumentType
  fileName: string
  fileSize?: number
  mimeType?: string
  uploadedAt: string
  uploadedBy: string
}

export interface LoanDocumentResponse {
  id: string
  loanId: string
  documentType: LoanDocumentType
  fileName: string
  uploadedAt: string
  uploadedBy: string
  // Resolved display name of the uploader (first + last, falling back to email). Backend
  // populates via a single batched user lookup keyed by uploadedBy. Null when the user has
  // been deleted; the UI renders "—" in that case.
  uploadedByName?: string | null
}
