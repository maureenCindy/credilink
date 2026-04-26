export type ApprovalDecision = 'APPROVED' | 'REJECTED'
export type ApprovalPhase = 'DISABLED' | 'DRAFTING' | 'AWAITING' | 'READY' | 'REJECTED' | 'COMPLETED' | 'NOT_APPLICABLE'

export interface LoanApprovalDecision {
  id: string
  approverId: string
  approverName?: string
  decision: ApprovalDecision
  comment?: string
  decidedAt: string
}

export interface LoanApprovalSummary {
  phase: ApprovalPhase
  requiredApprovers: number
  approvedCount: number
  eligibleApproverRoles: string[]
  enforceMakerChecker: boolean
  submittedAt?: string
  decisions: LoanApprovalDecision[]
  canCurrentUserDecide: boolean
  canCurrentUserSubmit: boolean
  canCurrentUserRecall: boolean
}
