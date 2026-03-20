import { useState, useCallback } from 'react'
import { useOnboardingStore, type StaffGroup, type EntityAccess } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'
import {
  Plus, Copy, Trash2, ChevronDown, ChevronLeft,
  Users, FileText, CreditCard, CheckCircle, ListTodo, TrendingUp, BarChart3, Search,
  Eye, Check,
} from 'lucide-react'

/* ════════════════════════════════════════════
   CONSTANTS
════════════════════════════════════════════ */

const COLOURS = [
  { key: 'blue',    bg: '#dbeafe', dot: '#3b82f6' },
  { key: 'emerald', bg: '#d1fae5', dot: '#10b981' },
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
    key: 'investors', icon: Users, name: 'Investors',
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
    actions: ['View', 'Approve', 'Reject', 'Export'],
    deps: { Approve: 'View', Reject: 'View' },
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
    key: 'analytics', icon: TrendingUp, name: 'Analytics',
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
   COMPONENT
════════════════════════════════════════════ */

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
  onSkip: () => void
  saving?: boolean
}

type EditorTab = 'identity' | 'access' | 'visibility'

export default function StaffGroupsStep({ active, onNext, onBack, onSkip, saving }: Props) {
  const { staffGroups, setStaffGroups } = useOnboardingStore()

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorTab, setEditorTab] = useState<EditorTab>('identity')
  const [draft, setDraft] = useState<StaffGroup | null>(null)
  const [openEntities, setOpenEntities] = useState<Set<string>>(new Set())
  const [unsaved, setUnsaved] = useState(false)

  /* ── Group list actions ── */
  const openEditor = useCallback((groupId: string | null) => {
    if (groupId === null) {
      const randomColour = COLOURS[Math.floor(Math.random() * COLOURS.length)].key
      setDraft({
        id: '',
        name: '',
        description: '',
        colour: randomColour,
        isSystem: false,
        featureAccess: emptyFeatureAccess(),
        fieldVisibility: emptyFieldVisibility(),
      })
      setEditingId(null)
    } else {
      const g = staffGroups.find(x => x.id === groupId)
      if (g) setDraft(JSON.parse(JSON.stringify(g)))
      setEditingId(groupId)
    }
    setEditorTab('identity')
    setOpenEntities(new Set())
    setUnsaved(false)
    setEditorOpen(true)
  }, [staffGroups])

  const closeEditor = useCallback(() => {
    setEditorOpen(false)
    setDraft(null)
  }, [])

  const saveGroup = useCallback(() => {
    if (!draft || !draft.name.trim()) return
    if (editingId === null) {
      const newGroup = { ...draft, id: 'g-' + Date.now() }
      setStaffGroups([...staffGroups, newGroup])
    } else {
      setStaffGroups(staffGroups.map(g => g.id === editingId ? { ...draft } : g))
    }
    closeEditor()
  }, [draft, editingId, staffGroups, setStaffGroups, closeEditor])

  const duplicateGroup = useCallback((id: string) => {
    const g = staffGroups.find(x => x.id === id)
    if (!g) return
    const copy: StaffGroup = JSON.parse(JSON.stringify(g))
    copy.id = 'g-' + Date.now()
    copy.name = 'Copy of ' + copy.name
    copy.isSystem = false
    setStaffGroups([...staffGroups, copy])
  }, [staffGroups, setStaffGroups])

  const deleteGroup = useCallback((id: string) => {
    setStaffGroups(staffGroups.filter(g => g.id !== id))
  }, [staffGroups, setStaffGroups])

  /* ── Draft updaters ── */
  const updateDraft = useCallback((updates: Partial<StaffGroup>) => {
    setDraft(prev => prev ? { ...prev, ...updates } : prev)
    setUnsaved(true)
  }, [])

  const toggleEntityMaster = useCallback((entityKey: string, enabled: boolean) => {
    if (!draft) return
    const fa = { ...draft.featureAccess, [entityKey]: { enabled, actions: enabled ? draft.featureAccess[entityKey].actions : [] } }
    const fv = { ...draft.fieldVisibility, [entityKey]: enabled ? draft.fieldVisibility[entityKey] : 'none' }
    setDraft({ ...draft, featureAccess: fa, fieldVisibility: fv })
    setUnsaved(true)
  }, [draft])

  const toggleAction = useCallback((entityKey: string, action: string) => {
    if (!draft) return
    const state = draft.featureAccess[entityKey]
    if (!state.enabled) return

    // Loan document actions require full investor visibility
    const LOAN_DOC_ACTIONS = ['View Documents', 'Upload Documents', 'Delete Documents']
    if (entityKey === 'loans' && LOAN_DOC_ACTIONS.includes(action) && !state.actions.includes(action)) {
      if (draft.fieldVisibility.investors !== 'full') {
        return // silently prevent — UI should indicate the constraint
      }
    }

    const entity = ENTITIES.find(e => e.key === entityKey)!
    const deps = entity.deps

    let newActions: string[]
    if (state.actions.includes(action)) {
      // Remove — also remove dependents
      newActions = state.actions.filter(a => a !== action && deps[a] !== action)
    } else {
      // Add — also add dependency
      newActions = [...state.actions, action]
      if (deps[action] && !newActions.includes(deps[action])) {
        newActions.push(deps[action])
      }
    }

    const fa = { ...draft.featureAccess, [entityKey]: { ...state, actions: newActions } }
    setDraft({ ...draft, featureAccess: fa })
    setUnsaved(true)
  }, [draft])

  const toggleEntityOpen = useCallback((entityKey: string) => {
    setOpenEntities(prev => {
      const next = new Set(prev)
      if (next.has(entityKey)) next.delete(entityKey)
      else next.add(entityKey)
      return next
    })
  }, [])

  const setTier = useCallback((entityKey: string, tierKey: string) => {
    if (!draft) return
    const fv = { ...draft.fieldVisibility, [entityKey]: tierKey }
    const nextDraft = { ...draft, fieldVisibility: fv }
    // When investor visibility drops below full, strip loan document actions
    if (entityKey === 'investors' && tierKey !== 'full') {
      const LOAN_DOC_ACTIONS = ['View Documents', 'Upload Documents', 'Delete Documents']
      const loanState = nextDraft.featureAccess.loans
      if (loanState) {
        const stripped = loanState.actions.filter((a: string) => !LOAN_DOC_ACTIONS.includes(a))
        if (stripped.length !== loanState.actions.length) {
          nextDraft.featureAccess = { ...nextDraft.featureAccess, loans: { ...loanState, actions: stripped } }
        }
      }
    }
    setDraft(nextDraft)
    setUnsaved(true)
  }, [draft])

  /* ── Computed counts ── */
  const totalActions = draft ? ENTITIES.reduce((sum, e) => sum + (draft.featureAccess[e.key]?.actions.length || 0), 0) : 0
  const configuredTiers = draft ? ENTITIES.filter(e =>
    draft.featureAccess[e.key]?.enabled && draft.fieldVisibility[e.key] && draft.fieldVisibility[e.key] !== 'none'
  ).length : 0

  if (!active) return null

  return (
    <StepPanel active={active}>
      <div className="ob-panel-body" style={{ position: 'relative' }}>
        {/* ═══ GROUP LIST VIEW ═══ */}
        <div className="s4-list-body">
          <div className="ob-panel-eyebrow">Step 4 of 6 &middot; Optional</div>
          <div className="ob-panel-title">Staff Groups</div>
          <div className="ob-panel-desc">
            Create groups to control what your staff can do and see. Each staff member belongs to one group.
            We've set up a <strong>Loan Officer</strong> group with sensible defaults — edit it or add your own.
          </div>

          <div className="s4-group-list">
            {staffGroups.map(g => {
              const col = getColour(g.colour)
              const enabledEntities = ENTITIES.filter(e => g.featureAccess[e.key]?.enabled)
              return (
                <div key={g.id} className="s4-group-card">
                  <div className="s4-group-card-inner">
                    <div className="s4-group-colour-dot" style={{ background: col.bg }}>
                      <div className="s4-colour-dot-inner" style={{ background: col.dot }} />
                    </div>
                    <div className="s4-group-card-info">
                      <div className="s4-group-card-name">
                        {g.name}
                        {g.isSystem && <span className="s4-system-badge">Default</span>}
                      </div>
                      <div className="s4-group-card-meta">
                        {enabledEntities.length} entities enabled
                      </div>
                    </div>
                    <div className="s4-group-card-actions">
                      <button className="s4-card-btn" onClick={() => openEditor(g.id)}>Edit</button>
                      <button className="s4-card-btn s4-card-btn-icon" onClick={() => duplicateGroup(g.id)} title="Duplicate">
                        <Copy size={14} />
                      </button>
                      {!g.isSystem && (
                        <button className="s4-card-btn s4-card-btn-icon s4-card-btn-danger" onClick={() => deleteGroup(g.id)} title="Delete">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  {enabledEntities.length > 0 && (
                    <div className="s4-perm-summary">
                      {enabledEntities.slice(0, 5).map(e => (
                        <div key={e.key} className="s4-perm-chip">
                          <div className="s4-perm-chip-dot" style={{ background: col.dot }} />
                          {e.name}
                        </div>
                      ))}
                      {enabledEntities.length > 5 && (
                        <div className="s4-perm-chip">+{enabledEntities.length - 5} more</div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <button className="s4-add-group-btn" onClick={() => openEditor(null)}>
            <div className="s4-add-icon"><Plus size={18} /></div>
            <span>Add a new group</span>
          </button>
        </div>

        {/* ═══ EDITOR OVERLAY ═══ */}
        {editorOpen && draft && (
          <div className="s4-editor-overlay">
            <div className="s4-editor-drawer">
              {/* Editor header */}
              <div className="s4-editor-header">
                <div className="s4-editor-header-top">
                  <button className="s4-editor-back-btn" onClick={closeEditor}>
                    <ChevronLeft size={14} />
                    Back to groups
                  </button>
                  <div className="s4-editor-title-row">
                    <div className="s4-editor-group-dot" style={{ background: getColour(draft.colour).bg }}>
                      <div className="s4-colour-dot-inner" style={{ background: getColour(draft.colour).dot }} />
                    </div>
                    <div>
                      <div className="s4-editor-name">{draft.name || 'New Group'}</div>
                      <div className="s4-editor-sub">
                        {draft.description ? draft.description.slice(0, 50) + (draft.description.length > 50 ? '...' : '') : 'No description'}
                      </div>
                    </div>
                    {unsaved && <div className="s4-unsaved-dot" title="Unsaved changes" />}
                  </div>
                </div>

                <div className="s4-editor-tabs">
                  <button
                    className={`s4-editor-tab ${editorTab === 'identity' ? 'active' : ''}`}
                    onClick={() => setEditorTab('identity')}
                  >
                    Identity
                  </button>
                  <button
                    className={`s4-editor-tab ${editorTab === 'access' ? 'active' : ''}`}
                    onClick={() => setEditorTab('access')}
                  >
                    Feature Access
                    <span className={`s4-tab-count ${editorTab === 'access' ? 'active' : ''}`}>{totalActions}</span>
                  </button>
                  <button
                    className={`s4-editor-tab ${editorTab === 'visibility' ? 'active' : ''}`}
                    onClick={() => setEditorTab('visibility')}
                  >
                    Field Visibility
                    <span className={`s4-tab-count ${editorTab === 'visibility' ? 'active' : ''}`}>{configuredTiers}</span>
                  </button>
                </div>
              </div>

              {/* Editor body */}
              <div className="s4-editor-body">
                {/* TAB 1: Identity */}
                {editorTab === 'identity' && (
                  <div className="s4-tab-panel">
                    <div className="s4-id-grid">
                      <div className="s4-id-field-full">
                        <div className="s4-field-label">
                          Group Name <span style={{ color: 'var(--ob-red-500, #ef4444)', marginLeft: 2 }}>*</span>
                        </div>
                        <input
                          type="text"
                          className="s4-field-input"
                          placeholder="e.g. Loan Officer, Finance Team"
                          value={draft.name}
                          onChange={e => updateDraft({ name: e.target.value })}
                        />
                      </div>
                      <div className="s4-id-field-full">
                        <div className="s4-field-label">
                          Description <span className="s4-field-optional">Optional</span>
                        </div>
                        <textarea
                          className="s4-field-textarea"
                          placeholder="Brief description of this group's role and responsibilities"
                          value={draft.description}
                          onChange={e => updateDraft({ description: e.target.value })}
                        />
                      </div>
                      <div className="s4-id-field-full">
                        <div className="s4-field-label">Group Colour</div>
                        <div className="s4-field-hint">Used to identify this group in staff lists and task assignments.</div>
                        <div className="s4-colour-grid">
                          {COLOURS.map(c => (
                            <div
                              key={c.key}
                              className={`s4-colour-swatch ${draft.colour === c.key ? 'selected' : ''}`}
                              style={{ background: c.bg }}
                              onClick={() => updateDraft({ colour: c.key })}
                              title={c.key}
                            >
                              <div className="s4-colour-dot-inner" style={{ background: c.dot }} />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: Feature Access */}
                {editorTab === 'access' && (
                  <div className="s4-tab-panel">
                    {ENTITIES.map(entity => {
                      const state = draft.featureAccess[entity.key] || { enabled: false, actions: [] }
                      const isOpen = openEntities.has(entity.key)
                      const Icon = entity.icon
                      return (
                        <div key={entity.key} className={`s4-entity-section ${state.enabled ? 'enabled' : ''} ${isOpen ? 'open' : ''}`}>
                          <div className="s4-entity-header" onClick={() => toggleEntityOpen(entity.key)}>
                            <div className="s4-entity-icon"><Icon size={18} /></div>
                            <div className="s4-entity-info">
                              <div className="s4-entity-name">{entity.name}</div>
                              <div className="s4-entity-status">
                                {state.enabled
                                  ? `${state.actions.length} action${state.actions.length !== 1 ? 's' : ''} enabled`
                                  : 'Disabled'}
                              </div>
                            </div>
                            <div className="s4-entity-header-right">
                              <span className="s4-entity-action-count">
                                {state.enabled ? `${state.actions.length}/${entity.actions.length}` : ''}
                              </span>
                              <label className="s4-master-toggle" onClick={e => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={state.enabled}
                                  onChange={e => toggleEntityMaster(entity.key, e.target.checked)}
                                />
                                <span className="s4-master-track" />
                              </label>
                              <ChevronDown size={12} className="s4-entity-chevron" />
                            </div>
                          </div>
                          {isOpen && (
                            <div className={`s4-entity-actions ${!state.enabled ? 'disabled' : ''}`}>
                              <div className="s4-action-grid">
                                {entity.actions.map(action => {
                                  const isChecked = state.actions.includes(action)
                                  const isAuto = isDependencyAutoEnabled(entity.key, action, state.actions)
                                  return (
                                    <div
                                      key={action}
                                      className={`s4-action-item ${isChecked ? 'checked' : ''} ${isAuto ? 'auto-enabled' : ''}`}
                                      onClick={() => toggleAction(entity.key, action)}
                                    >
                                      <div className="s4-action-box">
                                        {isChecked && <Check size={10} strokeWidth={2.5} />}
                                      </div>
                                      <div className="s4-action-label">
                                        {action}
                                        {isAuto && <span className="s4-auto-tag">(auto)</span>}
                                      </div>
                                    </div>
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
                  <div className="s4-tab-panel">
                    <div className="s4-fv-intro">
                      Control what fields staff in this group can see for each entity.
                      Only entities enabled in <strong>Feature Access</strong> are shown here.
                    </div>
                    {(() => {
                      const enabledEntities = ENTITIES.filter(e => draft.featureAccess[e.key]?.enabled)
                      if (enabledEntities.length === 0) {
                        return (
                          <div className="s4-fv-empty">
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
                            <div className="s4-fv-entity">
                              <div className="s4-fv-entity-header">
                                <Icon size={16} className="s4-fv-entity-icon" />
                                <div className="s4-fv-entity-name">{entity.name}</div>
                              </div>
                              <div className="s4-tier-selector">
                                {entity.tiers.map(t => (
                                  <button
                                    key={t.key}
                                    className={`s4-tier-opt ${currentTier === t.key ? 'selected' : ''}`}
                                    onClick={() => setTier(entity.key, t.key)}
                                  >
                                    {t.label}
                                  </button>
                                ))}
                              </div>
                              <div className="s4-fv-preview">
                                <div className="s4-fv-preview-header">
                                  <Eye size={11} />
                                  Staff in this group will see
                                </div>
                                <div className="s4-fv-preview-body">
                                  {entity.allFields.map(f => {
                                    const vis = visibleFields.includes(f)
                                    return (
                                      <div key={f} className={`s4-fv-field-chip ${vis ? 'visible' : 'hidden'}`}>
                                        {vis && <Check size={10} />} {f}
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>
                            {i < enabledEntities.length - 1 && <div className="s4-fv-divider" />}
                          </div>
                        )
                      })
                    })()}
                  </div>
                )}
              </div>

              {/* Editor footer */}
              <div className="s4-editor-footer">
                <div className="s4-editor-footer-left">
                  <button className="s4-card-btn" onClick={closeEditor}>Discard</button>
                </div>
                <div className="s4-editor-footer-right">
                  <button className="s4-save-btn" onClick={saveGroup}>Save Group</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <StepFooter onBack={onBack} onSkip={onSkip} onNext={onNext} saving={saving} />
    </StepPanel>
  )
}
