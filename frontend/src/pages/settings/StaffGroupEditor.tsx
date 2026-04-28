import { useState, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import type { StaffGroup, EntityAccess, CreateStaffGroupRequest, UpdateStaffGroupRequest } from '@/types/staff-group.types'
import type { User } from '@/types/auth.types'
import { staffGroupsApi } from '@/api/staff-groups.api'
import { usersApi } from '@/api/users.api'
import { toast } from 'sonner'
import {
  ChevronDown, ChevronLeft, X,
  Users, FileText, CreditCard, CheckCircle, ListTodo, TrendingUp, BarChart3, Search,
  Eye, Check, UserPlus,
} from 'lucide-react'

/* ════════════════════════════════════════════
   CONSTANTS
════════════════════════════════════════════ */

const COLOURS = [
  { key: 'blue',    bg: '#dbeafe', dot: '#3b82f6' },
  { key: 'emerald', bg: '#d1fae5', dot: '#0F7A52' },
  { key: 'violet',  bg: '#ede9fe', dot: '#7c3aed' },
  { key: 'amber',   bg: '#fef3c7', dot: '#f59e0b' },
  { key: 'rose',    bg: '#ffe4e6', dot: '#f43f5e' },
  { key: 'cyan',    bg: '#cffafe', dot: '#06b6d4' },
  { key: 'slate',   bg: '#e2e8f0', dot: '#64748b' },
  { key: 'orange',  bg: '#fed7aa', dot: '#ea580c' },
]

interface EntityDef {
  key: string
  icon: typeof Users
  name: string
  actions: string[]
  deps: Record<string, string>
  tiers: { key: string; label: string; fields: string[] }[]
  allFields: string[]
}

const ENTITIES: EntityDef[] = [
  {
    key: 'lenders', icon: Users, name: 'Investors',
    actions: ['View List', 'View Profile', 'Create', 'Edit', 'Export', 'View Documents', 'Upload Documents'],
    deps: { Edit: 'View Profile', Create: 'View Profile', 'View Documents': 'View Profile', 'Upload Documents': 'View Documents' },
    tiers: [
      { key: 'none',      label: 'None',      fields: [] },
      { key: 'reference', label: 'Reference', fields: ['Investor Code'] },
      { key: 'basic',     label: 'Basic',     fields: ['Investor Code', 'Full Name', 'Email'] },
      { key: 'standard',  label: 'Standard',  fields: ['Investor Code', 'Full Name', 'Email', 'Phone', 'Address', 'Currency'] },
      { key: 'full',      label: 'Full',      fields: ['Investor Code', 'Full Name', 'Email', 'Phone', 'Address', 'Currency', 'National ID', 'Bank Details', 'Tax ID', 'KYC Docs', 'Next of Kin'] },
    ],
    allFields: ['Investor Code', 'Full Name', 'Email', 'Phone', 'Address', 'Currency', 'National ID', 'Bank Details', 'Tax ID', 'KYC Docs', 'Next of Kin'],
  },
  {
    key: 'loans', icon: FileText, name: 'Loans',
    actions: ['View List', 'View Detail', 'Create', 'Edit', 'Change Status', 'Export', 'View Documents', 'Upload Documents', 'Delete Documents'],
    deps: { Edit: 'View Detail', Create: 'View Detail', 'Change Status': 'View Detail', 'View Documents': 'View Detail', 'Upload Documents': 'View Documents', 'Delete Documents': 'View Documents' },
    tiers: [
      { key: 'none',      label: 'None',      fields: [] },
      { key: 'reference', label: 'Reference', fields: ['Loan Code', 'Status'] },
      { key: 'basic',     label: 'Basic',     fields: ['Loan Code', 'Status', 'Investor', 'Disbursement Date', 'Maturity Date'] },
      { key: 'standard',  label: 'Standard',  fields: ['Loan Code', 'Status', 'Investor', 'Disbursement Date', 'Maturity Date', 'Principal', 'Interest Rate', 'Monthly Repayment'] },
      { key: 'full',      label: 'Full',      fields: ['Loan Code', 'Status', 'Investor', 'Disbursement Date', 'Maturity Date', 'Principal', 'Interest Rate', 'Monthly Repayment', 'Proceeds', 'Effective Rate', 'Total Interest', 'Notes'] },
    ],
    allFields: ['Loan Code', 'Status', 'Investor', 'Disbursement Date', 'Maturity Date', 'Principal', 'Interest Rate', 'Monthly Repayment', 'Proceeds', 'Effective Rate', 'Total Interest', 'Notes'],
  },
  {
    key: 'repayments', icon: CreditCard, name: 'Repayments',
    actions: ['View Schedule', 'Record Payment', 'Upload Proof', 'View Documents', 'Export'],
    deps: { 'Record Payment': 'View Schedule', 'Upload Proof': 'View Schedule', 'View Documents': 'View Schedule' },
    tiers: [
      { key: 'none',      label: 'None',      fields: [] },
      { key: 'reference', label: 'Reference', fields: ['Due Date', 'Status'] },
      { key: 'basic',     label: 'Basic',     fields: ['Due Date', 'Expected Amount', 'Status'] },
      { key: 'standard',  label: 'Standard',  fields: ['Due Date', 'Expected Amount', 'Status', 'Actual Paid', 'Payment Date', 'Variance'] },
      { key: 'full',      label: 'Full',      fields: ['Due Date', 'Expected Amount', 'Status', 'Actual Paid', 'Payment Date', 'Variance', 'Outstanding Balance', 'Proof of Payment', 'Notes'] },
    ],
    allFields: ['Due Date', 'Expected Amount', 'Status', 'Actual Paid', 'Payment Date', 'Variance', 'Outstanding Balance', 'Proof of Payment', 'Notes'],
  },
  {
    key: 'payments', icon: CheckCircle, name: 'Payments',
    actions: ['View', 'Edit', 'Delete', 'Approve', 'Reject', 'Export'],
    deps: { Edit: 'View', Delete: 'View', Approve: 'View', Reject: 'View' },
    tiers: [
      { key: 'none',      label: 'None',      fields: [] },
      { key: 'reference', label: 'Reference', fields: ['Payment Ref'] },
      { key: 'basic',     label: 'Basic',     fields: ['Payment Ref', 'Amount', 'Date'] },
      { key: 'standard',  label: 'Standard',  fields: ['Payment Ref', 'Amount', 'Date', 'Status', 'Method'] },
      { key: 'full',      label: 'Full',      fields: ['Payment Ref', 'Amount', 'Date', 'Status', 'Method', 'Currency', 'Exchange Rate', 'Proof'] },
    ],
    allFields: ['Payment Ref', 'Amount', 'Date', 'Status', 'Method', 'Currency', 'Exchange Rate', 'Proof'],
  },
  {
    key: 'tasks', icon: ListTodo, name: 'Tasks',
    actions: ['View Own', 'View All', 'Create', 'Mark Complete'],
    deps: { Create: 'View Own', 'Mark Complete': 'View Own' },
    tiers: [
      { key: 'none',  label: 'None',  fields: [] },
      { key: 'basic', label: 'Basic', fields: ['Title', 'Due Date', 'Status'] },
      { key: 'full',  label: 'Full',  fields: ['Title', 'Due Date', 'Status', 'Description', 'Priority', 'Assigned By'] },
    ],
    allFields: ['Title', 'Due Date', 'Status', 'Description', 'Priority', 'Assigned By'],
  },
  {
    key: 'analytics', icon: TrendingUp, name: 'Insights',
    actions: ['View'],
    deps: {},
    tiers: [
      { key: 'none', label: 'None', fields: [] },
      { key: 'full', label: 'Full', fields: ['All analytics data'] },
    ],
    allFields: ['All analytics data'],
  },
  {
    key: 'reports', icon: BarChart3, name: 'Reports',
    actions: ['View', 'Export CSV', 'Export PDF'],
    deps: {},
    tiers: [
      { key: 'none', label: 'None', fields: [] },
      { key: 'full', label: 'Full', fields: ['All report data'] },
    ],
    allFields: ['All report data'],
  },
  {
    key: 'auditlogs', icon: Search, name: 'Audit Logs',
    actions: ['View'],
    deps: {},
    tiers: [
      { key: 'none', label: 'None', fields: [] },
      { key: 'full', label: 'Full', fields: ['All audit entries'] },
    ],
    allFields: ['All audit entries'],
  },
]

function emptyFeatureAccess(): Record<string, EntityAccess> {
  return Object.fromEntries(ENTITIES.map(e => [e.key, { enabled: false, actions: [] as string[] }]))
}

function emptyFieldVisibility(): Record<string, string> {
  return Object.fromEntries(ENTITIES.map(e => [e.key, 'none']))
}

function isDependencyAutoEnabled(entityKey: string, action: string, currentActions: string[]): boolean {
  const entity = ENTITIES.find(e => e.key === entityKey)
  const deps = entity?.deps || {}
  return Object.entries(deps).some(([act, dep]) => dep === action && currentActions.includes(act))
}

function getColour(key: string) {
  return COLOURS.find(c => c.key === key) || COLOURS[0]
}

/* ════════════════════════════════════════════
   TYPES
════════════════════════════════════════════ */

interface DraftGroup {
  name: string
  description: string
  colour: string
  isSystem: boolean
  featureAccess: Record<string, EntityAccess>
  fieldVisibility: Record<string, string>
}

interface StaffGroupEditorProps {
  group: StaffGroup | null // null = creating new
  readOnly?: boolean
  initialTab?: EditorTab
  onClose: () => void
  onSaved: () => void
}

type EditorTab = 'identity' | 'access' | 'visibility' | 'members'

/* ════════════════════════════════════════════
   COMPONENT
════════════════════════════════════════════ */

export default function StaffGroupEditor({ group, readOnly = false, initialTab = 'identity', onClose, onSaved }: StaffGroupEditorProps) {
  const isEditing = group !== null
  const [editorTab, setEditorTab] = useState<EditorTab>(initialTab)
  const [assignedStaff, setAssignedStaff] = useState<User[]>([])
  const [loadingStaff, setLoadingStaff] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', firstName: '', lastName: '' })

  const fetchAssignedStaff = useCallback(() => {
    if (!group) return
    setLoadingStaff(true)
    usersApi.getAll({ size: 200 })
      .then(res => {
        setAssignedStaff(res.data.data.filter(u => u.staffGroupId === group.id))
      })
      .catch(() => {})
      .finally(() => setLoadingStaff(false))
  }, [group])

  useEffect(() => { fetchAssignedStaff() }, [fetchAssignedStaff])

  const handleInviteToGroup = async () => {
    if (!inviteForm.email.trim() || !inviteForm.firstName.trim() || !inviteForm.lastName.trim()) {
      toast.error('Please fill in all required fields')
      return
    }
    setInviting(true)
    try {
      await usersApi.invite({
        email: inviteForm.email.trim(),
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        role: 'STAFF',
        staffGroupId: group?.id,
      })
      toast.success(`Invitation sent to ${inviteForm.email}`)
      setInviteForm({ email: '', firstName: '', lastName: '' })
      setShowInvite(false)
      fetchAssignedStaff()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }
  const [saving, setSaving] = useState(false)
  const [openEntities, setOpenEntities] = useState<Set<string>>(new Set())

  const [draft, setDraft] = useState<DraftGroup>(() => {
    if (group) {
      return {
        name: group.name,
        description: group.description ?? '',
        colour: group.colour,
        isSystem: group.isSystem,
        featureAccess: JSON.parse(JSON.stringify(group.featureAccess || emptyFeatureAccess())),
        fieldVisibility: JSON.parse(JSON.stringify(group.fieldVisibility || emptyFieldVisibility())),
      }
    }
    return {
      name: '',
      description: '',
      colour: COLOURS[Math.floor(Math.random() * COLOURS.length)].key,
      isSystem: false,
      featureAccess: emptyFeatureAccess(),
      fieldVisibility: emptyFieldVisibility(),
    }
  })

  /* ── Draft updaters ── */
  const updateDraft = useCallback((updates: Partial<DraftGroup>) => {
    setDraft(prev => ({ ...prev, ...updates }))
  }, [])

  const toggleEntityMaster = useCallback((entityKey: string, enabled: boolean) => {
    setDraft(prev => ({
      ...prev,
      featureAccess: { ...prev.featureAccess, [entityKey]: { enabled, actions: enabled ? prev.featureAccess[entityKey].actions : [] } },
      fieldVisibility: { ...prev.fieldVisibility, [entityKey]: enabled ? prev.fieldVisibility[entityKey] : 'none' },
    }))
  }, [])

  const toggleAction = useCallback((entityKey: string, action: string) => {
    setDraft(prev => {
      const state = prev.featureAccess[entityKey]
      if (!state.enabled) return prev

      // Loan document actions require full investor visibility
      const LOAN_DOC_ACTIONS = ['View Documents', 'Upload Documents', 'Delete Documents']
      if (entityKey === 'loans' && LOAN_DOC_ACTIONS.includes(action) && !state.actions.includes(action)) {
        if (prev.fieldVisibility.lenders !== 'full') {
          toast.error('Loan document access requires full investor visibility')
          return prev
        }
      }

      const entity = ENTITIES.find(e => e.key === entityKey)!
      const deps = entity.deps

      let newActions: string[]
      if (state.actions.includes(action)) {
        newActions = state.actions.filter(a => a !== action && deps[a] !== action)
      } else {
        newActions = [...state.actions, action]
        if (deps[action] && !newActions.includes(deps[action])) {
          newActions.push(deps[action])
        }
      }

      return {
        ...prev,
        featureAccess: { ...prev.featureAccess, [entityKey]: { ...state, actions: newActions } },
      }
    })
  }, [])

  const toggleEntityOpen = useCallback((entityKey: string) => {
    setOpenEntities(prev => {
      const next = new Set(prev)
      if (next.has(entityKey)) next.delete(entityKey)
      else next.add(entityKey)
      return next
    })
  }, [])

  const setTier = useCallback((entityKey: string, tierKey: string) => {
    setDraft(prev => {
      const next = {
        ...prev,
        fieldVisibility: { ...prev.fieldVisibility, [entityKey]: tierKey },
      }
      // When investor visibility drops below full, strip loan document actions
      if (entityKey === 'lenders' && tierKey !== 'full') {
        const LOAN_DOC_ACTIONS = ['View Documents', 'Upload Documents', 'Delete Documents']
        const loanState = next.featureAccess.loans
        if (loanState) {
          const stripped = loanState.actions.filter(a => !LOAN_DOC_ACTIONS.includes(a))
          if (stripped.length !== loanState.actions.length) {
            next.featureAccess = { ...next.featureAccess, loans: { ...loanState, actions: stripped } }
          }
        }
      }
      return next
    })
  }, [])

  /* ── Save ── */
  const handleSave = async () => {
    if (!draft.name.trim()) {
      toast.error('Group name is required')
      return
    }
    setSaving(true)
    try {
      if (isEditing) {
        const payload: UpdateStaffGroupRequest = {
          name: draft.name.trim(),
          description: draft.description.trim() || undefined,
          colour: draft.colour,
          featureAccess: draft.featureAccess,
          fieldVisibility: draft.fieldVisibility,
          memberIds: group!.members.map(m => m.userId),
        }
        await staffGroupsApi.update(group!.id, payload)
        toast.success('Staff group updated')
      } else {
        const payload: CreateStaffGroupRequest = {
          name: draft.name.trim(),
          description: draft.description.trim() || undefined,
          colour: draft.colour,
          isSystem: false,
          featureAccess: draft.featureAccess,
          fieldVisibility: draft.fieldVisibility,
          memberIds: [],
        }
        await staffGroupsApi.create(payload)
        toast.success('Staff group created')
      }
      onSaved()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save group')
    } finally {
      setSaving(false)
    }
  }

  /* ── Computed counts ── */
  const totalActions = ENTITIES.reduce((sum, e) => sum + (draft.featureAccess[e.key]?.actions.length || 0), 0)
  const configuredTiers = ENTITIES.filter(e =>
    draft.featureAccess[e.key]?.enabled && draft.fieldVisibility[e.key] && draft.fieldVisibility[e.key] !== 'none'
  ).length

  const col = getColour(draft.colour)

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[5vh] overflow-y-auto">
      <div className="w-full max-w-2xl rounded-lg border bg-card shadow-lg">
        {/* Header */}
        <div className="border-b p-4">
          <div className="flex items-center justify-between">
            <button onClick={onClose} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ChevronLeft className="h-4 w-4" />
              Back to groups
            </button>
            <button onClick={onClose} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: col.bg }}>
              <div className="h-4 w-4 rounded-full" style={{ background: col.dot }} />
            </div>
            <div>
              <h3 className="text-base font-semibold">{readOnly ? draft.name : (draft.name || 'New Group')}</h3>
              <p className="text-xs text-muted-foreground">
                {draft.description ? draft.description.slice(0, 60) + (draft.description.length > 60 ? '...' : '') : 'No description'}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-4 flex gap-1 border-b -mb-4 -mx-4 px-4">
            {(isEditing ? ['identity', 'access', 'visibility', 'members'] as const : ['identity', 'access', 'visibility'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setEditorTab(tab)}
                className={cn(
                  'relative px-3 py-2 text-sm font-medium transition-colors',
                  editorTab === tab
                    ? 'text-foreground after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab === 'identity' ? 'Identity' : tab === 'access' ? 'Feature Access' : tab === 'visibility' ? 'Field Visibility' : 'Members'}
                {tab === 'access' && totalActions > 0 && (
                  <span className={cn(
                    'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                    editorTab === 'access' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}>{totalActions}</span>
                )}
                {tab === 'visibility' && configuredTiers > 0 && (
                  <span className={cn(
                    'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                    editorTab === 'visibility' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}>{configuredTiers}</span>
                )}
                {tab === 'members' && assignedStaff.length > 0 && (
                  <span className={cn(
                    'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                    editorTab === 'members' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}>{assignedStaff.length}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto p-4">
          {/* TAB 1: Identity */}
          {editorTab === 'identity' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Group Name <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  placeholder="e.g. Loan Officer, Finance Team"
                  value={draft.name}
                  onChange={e => updateDraft({ name: e.target.value })}
                  disabled={readOnly}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Description <span className="text-xs text-muted-foreground">(Optional)</span>
                </label>
                <textarea
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  placeholder="Brief description of this group's role and responsibilities"
                  value={draft.description}
                  onChange={e => updateDraft({ description: e.target.value })}
                  disabled={readOnly}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Group Colour</label>
                <p className="mb-2 text-xs text-muted-foreground">Used to identify this group in staff lists and task assignments.</p>
                <div className="flex flex-wrap gap-2">
                  {COLOURS.map(c => (
                    <button
                      key={c.key}
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-lg border-2 transition-all',
                        draft.colour === c.key ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                        readOnly && 'pointer-events-none'
                      )}
                      style={{ background: c.bg }}
                      onClick={() => updateDraft({ colour: c.key })}
                      title={c.key}
                      disabled={readOnly}
                    >
                      <div className="h-4 w-4 rounded-full" style={{ background: c.dot }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Feature Access */}
          {editorTab === 'access' && (
            <div className={cn('space-y-2', readOnly && 'pointer-events-none')}>
              {ENTITIES.map(entity => {
                const state = draft.featureAccess[entity.key] || { enabled: false, actions: [] }
                const isOpen = openEntities.has(entity.key)
                const Icon = entity.icon
                return (
                  <div key={entity.key} className={cn('rounded-lg border transition-colors', state.enabled ? 'border-primary/30 bg-primary/5' : '')}>
                    <div
                      className="flex cursor-pointer items-center gap-3 px-4 py-3"
                      onClick={() => toggleEntityOpen(entity.key)}
                    >
                      <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md', state.enabled ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{entity.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {state.enabled ? `${state.actions.length} action${state.actions.length !== 1 ? 's' : ''} enabled` : 'Disabled'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {state.enabled && (
                          <span className="text-xs text-muted-foreground">{state.actions.length}/{entity.actions.length}</span>
                        )}
                        <button
                          onClick={e => { e.stopPropagation(); toggleEntityMaster(entity.key, !state.enabled) }}
                          className={cn(
                            'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                            state.enabled ? 'bg-primary' : 'bg-muted'
                          )}
                        >
                          <span className={cn(
                            'pointer-events-none inline-block h-4 w-4 rounded-full bg-background shadow transition-transform',
                            state.enabled ? 'translate-x-4' : 'translate-x-0'
                          )} />
                        </button>
                        <ChevronDown className={cn('h-3 w-3 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
                      </div>
                    </div>
                    {isOpen && (
                      <div className={cn('border-t px-4 py-3', !state.enabled && 'opacity-40 pointer-events-none')}>
                        <div className="flex flex-wrap gap-2">
                          {entity.actions.map(action => {
                            const isChecked = state.actions.includes(action)
                            const isAuto = isDependencyAutoEnabled(entity.key, action, state.actions)
                            return (
                              <button
                                key={action}
                                onClick={() => toggleAction(entity.key, action)}
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                                  isChecked
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-input hover:bg-accent'
                                )}
                              >
                                <div className={cn(
                                  'flex h-3.5 w-3.5 items-center justify-center rounded-sm border',
                                  isChecked ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/30'
                                )}>
                                  {isChecked && <Check className="h-2.5 w-2.5" />}
                                </div>
                                {action}
                                {isAuto && <span className="text-[10px] text-muted-foreground">(auto)</span>}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* TAB 3: Field Visibility */}
          {editorTab === 'visibility' && (
            <div className={cn('space-y-4', readOnly && 'pointer-events-none')}>
              <p className="text-sm text-muted-foreground">
                Control what fields staff in this group can see for each entity. Only entities enabled in <strong>Feature Access</strong> are shown here.
              </p>
              {(() => {
                const enabledEntities = ENTITIES.filter(e => draft.featureAccess[e.key]?.enabled)
                if (enabledEntities.length === 0) {
                  return (
                    <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                      Enable entities in <strong>Feature Access</strong> to configure field visibility.
                    </div>
                  )
                }
                return enabledEntities.map((entity, i) => {
                  const currentTier = draft.fieldVisibility[entity.key] || 'none'
                  const tierDef = entity.tiers.find(t => t.key === currentTier) || entity.tiers[0]
                  const visibleFields = tierDef.fields
                  const Icon = entity.icon
                  return (
                    <div key={entity.key}>
                      <div className="rounded-lg border p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium">{entity.name}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {entity.tiers.map(t => (
                            <button
                              key={t.key}
                              className={cn(
                                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                currentTier === t.key
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted text-muted-foreground hover:bg-accent'
                              )}
                              onClick={() => setTier(entity.key, t.key)}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                        <div className="rounded-md bg-muted/50 p-3">
                          <div className="mb-2 flex items-center gap-1 text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                            <Eye className="h-3 w-3" />
                            Staff in this group will see
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {entity.allFields.map(f => {
                              const vis = visibleFields.includes(f)
                              return (
                                <span
                                  key={f}
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]',
                                    vis
                                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                      : 'bg-muted text-muted-foreground line-through'
                                  )}
                                >
                                  {vis && <Check className="h-2.5 w-2.5" />} {f}
                                </span>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                      {i < enabledEntities.length - 1 && <div className="my-2" />}
                    </div>
                  )
                })
              })()}
            </div>
          )}

          {/* TAB 4: Members */}
          {editorTab === 'members' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Staff assigned to this group.
                </p>
                <button
                  onClick={() => setShowInvite(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Invite Staff
                </button>
              </div>

              {/* Inline Invite Form */}
              {showInvite && (
                <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Invite to {draft.name}</p>
                    <button onClick={() => setShowInvite(false)} className="rounded-md p-1 text-muted-foreground hover:text-foreground">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Email <span className="text-destructive">*</span></label>
                    <input
                      type="email"
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      placeholder="colleague@company.com"
                      value={inviteForm.email}
                      onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium">First Name <span className="text-destructive">*</span></label>
                      <input
                        type="text"
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        placeholder="Lisa"
                        value={inviteForm.firstName}
                        onChange={e => setInviteForm(f => ({ ...f, firstName: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Last Name <span className="text-destructive">*</span></label>
                      <input
                        type="text"
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        placeholder="Karimi"
                        value={inviteForm.lastName}
                        onChange={e => setInviteForm(f => ({ ...f, lastName: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setShowInvite(false)} className="rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent">
                      Cancel
                    </button>
                    <button
                      onClick={handleInviteToGroup}
                      disabled={inviting}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {inviting ? 'Sending...' : 'Send Invitation'}
                    </button>
                  </div>
                </div>
              )}

              {loadingStaff ? (
                <div className="flex justify-center py-8 text-sm text-muted-foreground">Loading...</div>
              ) : assignedStaff.length === 0 && !showInvite ? (
                <div className="rounded-lg border border-dashed py-8 text-center">
                  <Users className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                  <p className="text-sm font-medium">No members yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">Invite staff to assign them to this group.</p>
                  <button
                    onClick={() => setShowInvite(true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-1.5 text-xs font-medium hover:bg-accent"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Invite Staff
                  </button>
                </div>
              ) : assignedStaff.length > 0 ? (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2.5 text-left text-xs font-medium">Name</th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium">Email</th>
                        <th className="px-4 py-2.5 text-left text-xs font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignedStaff.map(user => (
                        <tr key={user.id} className="border-b last:border-0">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                                {user.firstName.charAt(0)}{user.lastName.charAt(0)}
                              </div>
                              <span className="text-sm font-medium">{user.firstName} {user.lastName}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground">{user.email}</td>
                          <td className="px-4 py-2.5">
                            <span className={cn(
                              'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
                              user.status === 'Active'
                                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                            )}>
                              {user.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t p-4">
          <button onClick={onClose} className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
            {readOnly ? 'Close' : 'Discard'}
          </button>
          {!readOnly && (
            <button
              onClick={handleSave}
              disabled={saving || !draft.name.trim()}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : isEditing ? 'Update Group' : 'Create Group'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
