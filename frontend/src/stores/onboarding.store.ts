import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type OnboardingStep = 0 | 1 | 2 | 3 | 4 | 5

export interface WorkspaceData {
  organisationName: string
  country: string
  timezone: string
  currency: string
  notificationChannel: 'email' | 'sms' | 'both'
  dateFormat: string
  numberFormat: string
}

export type AgreementMode = 'BUILDER_FULL' | 'BUILDER_TRACK' | 'EXTERNAL_TRACK'

export interface ClauseData {
  id: string
  order: number
  title: string
  body: string
}

export interface PageConfig {
  paperSize: 'a4' | 'letter'
  marginTop: number
  marginBottom: number
  marginLeft: number
  marginRight: number
  fontScale: number
}

export interface AgreementData {
  agreementMode: AgreementMode
  allowExternalUpload: boolean
  // Legacy fields (kept for migration)
  mode: 'starter' | 'upload'
  starterTemplate: string | null
  uploadedFile: File | null
  uploadedFileName: string | null
  // Builder fields
  tagline: string
  jurisdiction: string
  clauses: ClauseData[]
  pageConfig: PageConfig
}

export interface EntityAccess {
  enabled: boolean
  actions: string[]
}

export interface StaffGroup {
  id: string
  name: string
  description: string
  colour: string
  isSystem: boolean
  featureAccess: Record<string, EntityAccess>
  fieldVisibility: Record<string, string>
}

export interface Invitee {
  id: string
  email: string
  fullName: string
  group: string
}

interface OnboardingState {
  currentStep: OnboardingStep
  completedSteps: Set<number>
  skippedSteps: Set<number>
  workspace: WorkspaceData
  agreement: AgreementData
  staffGroups: StaffGroup[]
  invitees: Invitee[]

  setStep: (step: OnboardingStep) => void
  nextStep: () => void
  prevStep: () => void
  skipStep: () => void
  markCompleted: (step: number) => void
  setWorkspace: (data: Partial<WorkspaceData>) => void
  setAgreement: (data: Partial<AgreementData>) => void
  setStaffGroups: (groups: StaffGroup[]) => void
  addInvitee: (invitee: Invitee) => void
  removeInvitee: (id: string) => void
  reset: () => void
}

const defaultWorkspace: WorkspaceData = {
  organisationName: '',
  country: 'Zimbabwe',
  timezone: 'Africa/Harare',
  currency: 'USD',
  notificationChannel: 'email',
  dateFormat: 'DD/MM/YYYY',
  numberFormat: '1,234.56',
}

const defaultPageConfig: PageConfig = {
  paperSize: 'a4',
  marginTop: 20,
  marginBottom: 20,
  marginLeft: 25,
  marginRight: 25,
  fontScale: 100,
}

const defaultAgreement: AgreementData = {
  agreementMode: 'BUILDER_FULL',
  allowExternalUpload: false,
  mode: 'starter',
  starterTemplate: null,
  uploadedFile: null,
  uploadedFileName: null,
  tagline: '',
  jurisdiction: '',
  clauses: [],
  pageConfig: { ...defaultPageConfig },
}

const defaultStaffGroups: StaffGroup[] = [
  {
    id: 'g-default-lo',
    name: 'Loan Officer',
    description: 'Day-to-day loan management and repayment processing.',
    colour: 'blue',
    isSystem: true,
    featureAccess: {
      investors:  { enabled: true,  actions: ['View List', 'View Profile'] },
      loans:      { enabled: true,  actions: ['View List', 'View Detail', 'Create', 'Edit'] },
      repayments: { enabled: true,  actions: ['View Schedule', 'Record Payment', 'Upload Proof'] },
      payments:   { enabled: true,  actions: ['View'] },
      tasks:      { enabled: true,  actions: ['View Own', 'Mark Complete'] },
      reports:    { enabled: false, actions: [] },
      auditlogs:  { enabled: false, actions: [] },
    },
    fieldVisibility: {
      investors: 'basic',
      loans: 'standard',
      repayments: 'standard',
      payments: 'basic',
      tasks: 'basic',
      reports: 'none',
      auditlogs: 'none',
    },
  },
]

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      currentStep: 0 as OnboardingStep,
      completedSteps: new Set<number>(),
      skippedSteps: new Set<number>(),
      workspace: { ...defaultWorkspace },
      agreement: { ...defaultAgreement },
      staffGroups: [...defaultStaffGroups],
      invitees: [],

      setStep: (step) => set({ currentStep: step }),

      nextStep: () => {
        const { currentStep } = get()
        if (currentStep < 5) {
          const completed = new Set(get().completedSteps)
          completed.add(currentStep)
          set({ currentStep: (currentStep + 1) as OnboardingStep, completedSteps: completed })
        }
      },

      prevStep: () => {
        const { currentStep } = get()
        if (currentStep > 0) set({ currentStep: (currentStep - 1) as OnboardingStep })
      },

      skipStep: () => {
        const { currentStep } = get()
        const skipped = new Set(get().skippedSteps)
        skipped.add(currentStep)
        const completed = new Set(get().completedSteps)
        completed.add(currentStep)
        if (currentStep < 5) {
          set({
            currentStep: (currentStep + 1) as OnboardingStep,
            skippedSteps: skipped,
            completedSteps: completed,
          })
        }
      },

      markCompleted: (step) => {
        const completed = new Set(get().completedSteps)
        completed.add(step)
        set({ completedSteps: completed })
      },

      setWorkspace: (data) =>
        set((s) => ({ workspace: { ...s.workspace, ...data } })),

      setAgreement: (data) =>
        set((s) => ({ agreement: { ...s.agreement, ...data } })),

      setStaffGroups: (groups) => set({ staffGroups: groups }),

      addInvitee: (invitee) =>
        set((s) => ({ invitees: [...s.invitees, invitee] })),

      removeInvitee: (id) =>
        set((s) => ({ invitees: s.invitees.filter((i) => i.id !== id) })),

      reset: () =>
        set({
          currentStep: 0,
          completedSteps: new Set(),
          skippedSteps: new Set(),
          workspace: { ...defaultWorkspace },
          agreement: { ...defaultAgreement },
          staffGroups: [...defaultStaffGroups],
          invitees: [],
        }),
    }),
    {
      name: 'repayintel-onboarding',
      // Sets don't serialize to JSON natively, so we need custom storage
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name)
          if (!str) return null
          const parsed = JSON.parse(str)
          if (parsed?.state) {
            parsed.state.completedSteps = new Set(parsed.state.completedSteps || [])
            parsed.state.skippedSteps = new Set(parsed.state.skippedSteps || [])
            // Ensure agreement has all required fields (handles schema migration)
            if (parsed.state.agreement) {
              parsed.state.agreement.uploadedFile = null
              if (!('clauses' in parsed.state.agreement)) parsed.state.agreement.clauses = []
              // Migrate old Record<number, ClauseData> to ordered array
              if (parsed.state.agreement.clauses && !Array.isArray(parsed.state.agreement.clauses)) {
                parsed.state.agreement.clauses = []
              }
              if (!('tagline' in parsed.state.agreement)) parsed.state.agreement.tagline = ''
              if (!('jurisdiction' in parsed.state.agreement)) parsed.state.agreement.jurisdiction = ''
              if (!('agreementMode' in parsed.state.agreement)) parsed.state.agreement.agreementMode = 'BUILDER_FULL'
              if (!('allowExternalUpload' in parsed.state.agreement)) parsed.state.agreement.allowExternalUpload = false
              if (!('pageConfig' in parsed.state.agreement)) {
                parsed.state.agreement.pageConfig = { paperSize: 'a4', marginTop: 20, marginBottom: 20, marginLeft: 25, marginRight: 25, fontScale: 100 }
              }
            }
            // Migrate old StaffGroup schema (permissions-based) to new entity-based model
            if (parsed.state.staffGroups && Array.isArray(parsed.state.staffGroups)) {
              const needsMigration = parsed.state.staffGroups.some(
                (g: Record<string, unknown>) => 'permissions' in g && !('featureAccess' in g)
              )
              if (needsMigration) {
                parsed.state.staffGroups = JSON.parse(JSON.stringify(defaultStaffGroups))
              }
            }
          }
          return parsed
        },
        setItem: (name, value) => {
          const serialized = {
            ...value,
            state: {
              ...value.state,
              completedSteps: [...(value.state.completedSteps || [])],
              skippedSteps: [...(value.state.skippedSteps || [])],
              agreement: {
                ...value.state.agreement,
                uploadedFile: null, // Don't persist File objects
              },
            },
          }
          localStorage.setItem(name, JSON.stringify(serialized))
        },
        removeItem: (name) => localStorage.removeItem(name),
      },
    }
  )
)
