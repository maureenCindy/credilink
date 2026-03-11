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

export interface ClauseData {
  title: string
  body: string
}

export interface AgreementData {
  mode: 'starter' | 'upload'
  starterTemplate: string | null
  uploadedFile: File | null
  uploadedFileName: string | null
  tagline: string
  jurisdiction: string
  clauses: Record<number, ClauseData>
}

export interface StaffGroup {
  name: string
  permissions: Record<string, boolean>
  investorFieldPreset: string
  loanFieldPreset: string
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

const defaultAgreement: AgreementData = {
  mode: 'starter',
  starterTemplate: null,
  uploadedFile: null,
  uploadedFileName: null,
  tagline: '',
  jurisdiction: '',
  clauses: {},
}

const defaultStaffGroups: StaffGroup[] = [
  {
    name: 'Loan Officer',
    permissions: {
      view_investors: true,
      create_edit_investors: true,
      view_loans: true,
      create_edit_loans: true,
      record_payments: true,
      approve_payments: false,
      view_manage_tasks: true,
      view_reports: false,
      export_data: false,
    },
    investorFieldPreset: 'Contact',
    loanFieldPreset: 'Standard',
  },
  {
    name: 'Finance',
    permissions: {
      view_investors: true,
      create_edit_investors: false,
      view_loans: true,
      create_edit_loans: false,
      record_payments: false,
      approve_payments: true,
      view_manage_tasks: false,
      view_reports: true,
      export_data: true,
    },
    investorFieldPreset: 'Profile',
    loanFieldPreset: 'Full',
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
              if (!('clauses' in parsed.state.agreement)) parsed.state.agreement.clauses = {}
              if (!('tagline' in parsed.state.agreement)) parsed.state.agreement.tagline = ''
              if (!('jurisdiction' in parsed.state.agreement)) parsed.state.agreement.jurisdiction = ''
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
