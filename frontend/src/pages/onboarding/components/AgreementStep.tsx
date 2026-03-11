import { useState, useCallback, useMemo } from 'react'
import {
  ArrowLeft, ChevronDown, Eye, Check, Plus, GripVertical, X, FileText, Lock,
  Hammer, Download, FolderOpen, FileUp, File,
} from 'lucide-react'
import { useOnboardingStore, type ClauseData, type AgreementMode, type PageConfig } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'

/* ── Default clause definitions (PRD v2.7 — all optional, 10 defaults) ── */
const DEFAULT_CLAUSES: { id: string; title: string; body: string }[] = [
  { id: 'purpose', title: 'Purpose of Loan', body: "The Investor agrees to advance the Principal Amount to the Borrower for the purpose of the Borrower's business and investment activities. The Borrower shall use the proceeds solely for lawful business purposes." },
  { id: 'repayment', title: 'Repayment Obligation', body: 'The Borrower unconditionally agrees to repay the Maturity Amount per the schedule in Section 3 and Appendix A. Each payment shall reference {{loan_code}}/[Period Number]. Proof of payment must be submitted within 24 hours of each transfer.' },
  { id: 'late_payment', title: 'Late Payment Penalty', body: 'If any instalment is not received by its due date, a late fee of 2% of the overdue amount per month (or part thereof) applies from the due date until the date of actual payment, without prejudice to any other remedy.' },
  { id: 'default', title: 'Default', body: 'An event of default occurs if: (i) any instalment remains unpaid for more than 14 days after its due date; (ii) the Borrower becomes insolvent or enters liquidation; (iii) a material misrepresentation is made by either Party; or (iv) a material breach is not remedied within 7 days of written notice. On default, the full outstanding Maturity Amount becomes immediately due and payable.' },
  { id: 'early_repayment', title: 'Early Repayment', body: "The Borrower may repay the outstanding balance in full at any time before the Maturity Date by giving 7 calendar days' written notice to the Investor. No early repayment penalty applies." },
  { id: 'confidentiality', title: 'Confidentiality', body: 'Each Party shall keep the terms of this Agreement strictly confidential and shall not disclose them to any third party without the prior written consent of the other Party, except as required by applicable law or regulation.' },
  { id: 'representations', title: 'Representations & Warranties', body: 'Each Party warrants that: (i) it has full legal capacity and authority to enter into this Agreement; (ii) this Agreement constitutes a valid and binding obligation; and (iii) entry into and performance of this Agreement does not breach any applicable law or existing agreement.' },
  { id: 'amendments', title: 'Amendments', body: 'No amendment, variation, or modification to this Agreement shall be valid unless it is in writing and duly signed by authorised representatives of both Parties.' },
  { id: 'next_of_kin', title: 'Investor Next of Kin', body: 'The Investor nominates {{investor_next_of_kin_name}} ({{investor_next_of_kin_relationship}}), contactable at {{investor_next_of_kin_contact}}, as next of kin. In the event of the Investor\'s death or incapacity, all rights and obligations under this Agreement shall pass to the nominated next of kin, who shall be entitled to receive all outstanding payments due under this Agreement.' },
  { id: 'governing_law', title: 'Governing Law & Jurisdiction', body: 'This Agreement is governed by and construed in accordance with the laws of {{governing_law_jurisdiction}}. Any dispute arising out of or in connection with this Agreement shall be subject to the exclusive jurisdiction of the courts of {{governing_law_jurisdiction}}.' },
  { id: 'entire_agreement', title: 'Entire Agreement', body: 'This Agreement, together with its Appendices, constitutes the entire agreement between the Parties with respect to the subject matter hereof and supersedes all prior negotiations, representations, warranties, and understandings between the Parties.' },
]

function buildDefaultClauses(): ClauseData[] {
  return DEFAULT_CLAUSES.map((c, i) => ({ id: c.id, order: i, title: c.title, body: c.body }))
}

let clauseCounter = 100

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
  saving?: boolean
}

export default function AgreementStep({ active, onNext, onBack, saving }: Props) {
  const { agreement, setAgreement, workspace } = useOnboardingStore()
  const [subView, setSubView] = useState<'picker' | 'builder' | 'external'>(
    agreement.clauses.length > 0 ? 'builder' : 'picker'
  )
  const [selectedMode, setSelectedMode] = useState<AgreementMode>(agreement.agreementMode)
  const [activeTab, setActiveTab] = useState<'header' | 'clauses' | 'page'>('header')
  const [openClause, setOpenClause] = useState<string | null>(null)
  const [dragIdx, setDragIdx] = useState<number | null>(null)

  /* ── Mode picker actions ── */
  const handleContinue = useCallback(() => {
    setAgreement({ agreementMode: selectedMode })
    if (selectedMode === 'EXTERNAL_TRACK') {
      setSubView('external')
    } else {
      // Initialize clauses if empty
      if (agreement.clauses.length === 0) {
        setAgreement({ clauses: buildDefaultClauses(), mode: 'starter', starterTemplate: 'blank' })
      }
      setSubView('builder')
    }
  }, [selectedMode, agreement.clauses.length, setAgreement])

  const handleBackToPicker = useCallback(() => {
    setSubView('picker')
  }, [])

  /* ── External mode actions ── */
  const handleSaveExternal = useCallback(() => {
    setAgreement({ agreementMode: 'EXTERNAL_TRACK' })
    onNext()
  }, [setAgreement, onNext])

  /* ── Clause helpers ── */
  const updateClause = useCallback((id: string, field: 'title' | 'body', value: string) => {
    const clauses = agreement.clauses.map(c => c.id === id ? { ...c, [field]: value } : c)
    setAgreement({ clauses })
  }, [agreement.clauses, setAgreement])

  const addClause = useCallback(() => {
    clauseCounter++
    const newClause: ClauseData = {
      id: `custom_${clauseCounter}`,
      order: agreement.clauses.length,
      title: '',
      body: '',
    }
    setAgreement({ clauses: [...agreement.clauses, newClause] })
    setOpenClause(newClause.id)
    setActiveTab('clauses')
  }, [agreement.clauses, setAgreement])

  const removeClause = useCallback((id: string) => {
    const clauses = agreement.clauses
      .filter(c => c.id !== id)
      .map((c, i) => ({ ...c, order: i }))
    setAgreement({ clauses })
    if (openClause === id) setOpenClause(null)
  }, [agreement.clauses, openClause, setAgreement])

  /* ── Drag-to-reorder ── */
  const handleDragStart = useCallback((idx: number) => {
    setDragIdx(idx)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent, idx: number) => {
    e.preventDefault()
    if (dragIdx === null || dragIdx === idx) return
    const items = [...agreement.clauses]
    const [moved] = items.splice(dragIdx, 1)
    items.splice(idx, 0, moved)
    const reordered = items.map((c, i) => ({ ...c, order: i }))
    setAgreement({ clauses: reordered })
    setDragIdx(idx)
  }, [dragIdx, agreement.clauses, setAgreement])

  const handleDragEnd = useCallback(() => {
    setDragIdx(null)
  }, [])

  /* ── Page config ── */
  const updatePageConfig = useCallback((updates: Partial<PageConfig>) => {
    setAgreement({ pageConfig: { ...agreement.pageConfig, ...updates } })
  }, [agreement.pageConfig, setAgreement])

  /* ── Clause completion stats ── */
  const completedCount = useMemo(
    () => agreement.clauses.filter(c => c.title.trim() && c.body.trim()).length,
    [agreement.clauses]
  )

  /* ── Save builder ── */
  const handleSaveBuilder = useCallback(() => {
    onNext()
  }, [onNext])

  /* ═══ SUB-STATE 3a: Mode Picker ═══ */
  if (active && subView === 'picker') {
    return (
      <StepPanel active={active}>
        <div className="ob-panel-body" style={{ maxWidth: 640 }}>
          <div className="s2-form-eyebrow">Step 3 of 6 &middot; Required</div>
          <div className="ob-panel-title">Loan Agreement Setup</div>
          <div className="ob-panel-desc">
            How does your workspace produce and manage loan agreements?
            Choose the approach that fits how you work.
            You can change this any time in Settings.
          </div>

          <div className="mode-grid">
            {/* Mode 1: Builder + Full Workflow */}
            <div
              className={`mode-card${selectedMode === 'BUILDER_FULL' ? ' selected' : ''}`}
              onClick={() => setSelectedMode('BUILDER_FULL')}
            >
              <div className="mode-card-icon"><Hammer size={22} /></div>
              <div className="mode-card-content">
                <div className="mode-card-name">
                  Builder + Full Workflow
                  <span className="mode-badge mode-badge-blue">Recommended</span>
                </div>
                <div className="mode-card-desc">
                  RepayIntel generates professional agreements from your configured template.
                  Signed copies are uploaded and stored in-app. Full digital document trail.
                </div>
                <div className="mode-card-steps">
                  <span className="mode-step-chip">Generate PDF</span>
                  <span className="mode-step-chip">Send to investor</span>
                  <span className="mode-step-chip">Upload signed copy</span>
                  <span className="mode-step-chip">Activate loan</span>
                </div>
              </div>
            </div>

            {/* Mode 2: Builder + Track Only */}
            <div
              className={`mode-card${selectedMode === 'BUILDER_TRACK' ? ' selected' : ''}`}
              onClick={() => setSelectedMode('BUILDER_TRACK')}
            >
              <div className="mode-card-icon"><Download size={22} /></div>
              <div className="mode-card-content">
                <div className="mode-card-name">
                  Builder + Track Only
                  <span className="mode-badge mode-badge-green">Private signing</span>
                </div>
                <div className="mode-card-desc">
                  RepayIntel generates agreements from your template. You download and handle
                  signing offline. The app tracks status only &mdash; no files stored server-side.
                </div>
                <div className="mode-card-steps">
                  <span className="mode-step-chip">Generate PDF</span>
                  <span className="mode-step-chip">Download &amp; sign offline</span>
                  <span className="mode-step-chip">Mark as signed</span>
                  <span className="mode-step-chip">Activate loan</span>
                </div>
              </div>
            </div>

            {/* Mode 3: External + Track Only */}
            <div
              className={`mode-card${selectedMode === 'EXTERNAL_TRACK' ? ' selected' : ''}`}
              onClick={() => setSelectedMode('EXTERNAL_TRACK')}
            >
              <div className="mode-card-icon"><FolderOpen size={22} /></div>
              <div className="mode-card-content">
                <div className="mode-card-name">
                  External + Track Only
                  <span className="mode-badge mode-badge-slate">Own template</span>
                </div>
                <div className="mode-card-desc">
                  You produce agreements outside RepayIntel using your own template or lawyer.
                  RepayIntel tracks loans and repayments only. Optionally upload signed copies per loan.
                </div>
                <div className="mode-card-steps">
                  <span className="mode-step-chip">Agreement handled externally</span>
                  <span className="mode-step-chip">Activate loan directly</span>
                </div>
              </div>
            </div>
          </div>

          {selectedMode === 'EXTERNAL_TRACK' && (
            <div className="mode-privacy-note">
              <Lock size={14} />
              <span>Your agreement documents stay entirely in your hands &mdash; RepayIntel never stores them unless you choose to upload a copy.</span>
            </div>
          )}
        </div>

        <StepFooter onBack={onBack} onNext={handleContinue} nextLabel="Continue &rarr;" saving={saving} />
      </StepPanel>
    )
  }

  /* ═══ SUB-STATE 3b (External): Confirmation ═══ */
  if (active && subView === 'external') {
    return (
      <StepPanel active={active}>
        <div className="ob-panel-body" style={{ maxWidth: 640 }}>
          <button className="s2-back-btn" onClick={handleBackToPicker}>
            <ArrowLeft size={14} />
            Back to agreement setup
          </button>
          <div className="s2-form-eyebrow">Step 3 of 6 &middot; External + Track Only</div>
          <div className="ob-panel-title" style={{ fontSize: 26 }}>External Agreement Mode</div>
          <div className="ob-panel-desc" style={{ marginBottom: 0 }}>
            You manage agreements entirely outside RepayIntel. Your loan workflow will look like this:
          </div>

          <div className="ext-workflow">
            <div className="ext-workflow-title">Your Loan Workflow</div>
            <div className="ext-workflow-steps">
              <div className="ext-wf-step">
                <div className="ext-wf-num">1</div>
                <div className="ext-wf-text"><strong>Create loan</strong> &mdash; loan is saved as Draft.</div>
              </div>
              <div className="ext-wf-step">
                <div className="ext-wf-num">2</div>
                <div className="ext-wf-text"><strong>Handle agreement externally</strong> &mdash; use your own template, lawyer, or process.</div>
              </div>
              <div className="ext-wf-step">
                <div className="ext-wf-num">3</div>
                <div className="ext-wf-text"><strong>Activate loan directly</strong> &mdash; no agreement upload required in RepayIntel.</div>
              </div>
              <div className="ext-wf-step">
                <div className="ext-wf-num">4</div>
                <div className="ext-wf-text"><strong>Repayment schedule generated</strong> &mdash; loan tracking begins immediately.</div>
              </div>
            </div>
          </div>

          <div className="toggle-row">
            <div className="toggle-info">
              <div className="toggle-label">Allow optional upload of signed agreements</div>
              <div className="toggle-hint">
                A file upload slot will appear on each loan. Uploading is never required &mdash;
                it&apos;s purely for your own records.
              </div>
            </div>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={agreement.allowExternalUpload}
                onChange={(e) => setAgreement({ allowExternalUpload: e.target.checked })}
              />
              <span className="toggle-track" />
            </label>
          </div>

          <div className="mode-privacy-note">
            <Lock size={14} />
            <span>RepayIntel will never store your agreement documents unless you explicitly upload them.</span>
          </div>
        </div>

        <StepFooter onBack={handleBackToPicker} onNext={handleSaveExternal} saving={saving} />
      </StepPanel>
    )
  }

  /* ═══ SUB-STATE 3b (Builder): Split-panel editor ═══ */
  if (active && subView === 'builder') {
    return (
      <StepPanel active={active}>
        <div className="s2-split">
          {/* LEFT: Configuration form */}
          <div className="s2-form-col">
            <div className="s2-form-header">
              <button className="s2-back-btn" onClick={handleBackToPicker}>
                <ArrowLeft size={14} />
                Back to agreement setup
              </button>
              <div className="s2-form-eyebrow">Step 3 of 6 &middot; Required</div>
              <div className="s2-form-title">Agreement Template</div>
              <div className="s2-form-sub">
                Configure your clause content and header variables. These are saved once and reused across all agreements.
                Loan and investor data are <span className="s2-auto-chip">auto-filled</span> at generation time.
              </div>
            </div>

            {/* Completion bar */}
            <div className="s2-completion-bar">
              <div className="s2-completion-pips">
                {agreement.clauses.map((c) => {
                  const done = c.title.trim() && c.body.trim()
                  return <div key={c.id} className={`s2-pip${done ? ' opt-done' : ''}`} />
                })}
              </div>
              <div className="s2-completion-text">
                <span>{completedCount}</span> / {agreement.clauses.length} clauses
              </div>
            </div>

            {/* Tabs */}
            <div className="s2-tabs">
              <button className={`s2-tab${activeTab === 'header' ? ' active' : ''}`} onClick={() => setActiveTab('header')}>Header</button>
              <button className={`s2-tab${activeTab === 'clauses' ? ' active' : ''}`} onClick={() => setActiveTab('clauses')}>
                Clauses <span className="s2-tab-counter">{completedCount}/{agreement.clauses.length}</span>
              </button>
              <button className={`s2-tab${activeTab === 'page' ? ' active' : ''}`} onClick={() => setActiveTab('page')}>Page</button>
            </div>

            {/* Tab: Header */}
            <div className={`s2-tab-panel${activeTab === 'header' ? ' active' : ''}`}>
              <div className="s2-form-body">
                <div className="s2-section-label">Document Header</div>

                <div className="s2-field">
                  <label className="s2-label">
                    Workspace Tagline
                    <span className="s2-token-chip">{'{{workspace_tagline}}'}</span>
                    <span className="s2-badge opt">Optional</span>
                  </label>
                  <input
                    type="text"
                    className="s2-input"
                    placeholder="e.g. Private Investment & Lending"
                    maxLength={80}
                    value={agreement.tagline}
                    onChange={(e) => setAgreement({ tagline: e.target.value })}
                  />
                  <div className="s2-hint">Shown beneath your workspace name in the agreement header. Leave blank to hide.</div>
                </div>

                <div className="s2-field">
                  <label className="s2-label">
                    Governing Law &amp; Jurisdiction
                    <span className="s2-token-chip">{'{{governing_law_jurisdiction}}'}</span>
                    <span className="s2-badge req">Required</span>
                  </label>
                  <input
                    type="text"
                    className="s2-input"
                    placeholder="e.g. Zimbabwe, England and Wales, South Africa"
                    value={agreement.jurisdiction}
                    onChange={(e) => setAgreement({ jurisdiction: e.target.value })}
                  />
                  <div className="s2-hint">Used in the Governing Law clause. Applied to the live preview automatically.</div>
                </div>

                <div style={{ height: 1, background: 'var(--ob-divider)', margin: '20px 0 16px' }} />
                <div className="s2-section-label">Auto-filled at Generation Time</div>
                <div className="s2-token-grid">
                  <div className="s2-token-card">
                    <div className="s2-token-card-label">Workspace</div>
                    <div className="s2-token-card-list">
                      {'{{workspace_name}}'}<br />
                      {'{{owner_name}}'}<br />
                      {'{{owner_email}}'}<br />
                      {'{{owner_address}}'}
                    </div>
                  </div>
                  <div className="s2-token-card">
                    <div className="s2-token-card-label">Loan + Investor</div>
                    <div className="s2-token-card-list">
                      {'{{loan_code}}'}<br />
                      {'{{principal_amount}}'}<br />
                      {'{{maturity_date}}'}<br />
                      {'{{investor_full_name}}'}
                    </div>
                  </div>
                </div>
                <div className="s2-hint">+ witness name &amp; email asked in the generation wizard each time.</div>
              </div>
            </div>

            {/* Tab: Clauses */}
            <div className={`s2-tab-panel${activeTab === 'clauses' ? ' active' : ''}`}>
              <div className="s2-form-body">
                <div className="s2-section-label">Terms &amp; Conditions &mdash; Clauses</div>
                <div className="s2-section-sub">
                  All clauses are optional. Defaults are pre-loaded as a starting point.
                  Edit, delete, reorder, or add custom clauses freely.
                </div>

                <div className="s2-clause-list">
                  {agreement.clauses.map((clause, idx) => {
                    const isOpen = openClause === clause.id
                    const isDone = clause.title.trim() && clause.body.trim()
                    return (
                      <div
                        key={clause.id}
                        className={`s2-clause${isOpen ? ' open' : ''}${isDone ? ' complete' : ''}`}
                        draggable
                        onDragStart={() => handleDragStart(idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDragEnd={handleDragEnd}
                      >
                        <div className="s2-clause-head" onClick={() => setOpenClause(isOpen ? null : clause.id)}>
                          <div className="s2-clause-drag" onMouseDown={(e) => e.stopPropagation()}>
                            <GripVertical size={14} />
                          </div>
                          <div className={`s2-clause-num${isDone ? ' done-green' : ''}`}>{idx + 1}</div>
                          <div className="s2-clause-meta">
                            <div className="s2-clause-label">{clause.title || `Clause ${idx + 1}`}</div>
                            <div className={`s2-clause-status ${isDone ? 'done' : 'empty'}`}>
                              {isDone ? <><Check size={10} /> Complete</> : 'Empty'}
                            </div>
                          </div>
                          <div className="s2-clause-right">
                            <button
                              className="s2-clause-delete"
                              onClick={(e) => { e.stopPropagation(); removeClause(clause.id) }}
                              title="Remove clause"
                            >
                              <X size={14} />
                            </button>
                            <ChevronDown size={13} className="s2-clause-chevron" />
                          </div>
                        </div>
                        <div className="s2-clause-body">
                          <div className="s2-field">
                            <label className="s2-label">Title</label>
                            <input
                              type="text"
                              className="s2-input"
                              value={clause.title}
                              placeholder="Clause title"
                              onChange={(e) => updateClause(clause.id, 'title', e.target.value)}
                            />
                          </div>
                          <div className="s2-field" style={{ marginBottom: 0 }}>
                            <label className="s2-label">Body</label>
                            <textarea
                              className="s2-textarea"
                              rows={4}
                              value={clause.body}
                              placeholder="Clause body text..."
                              onChange={(e) => updateClause(clause.id, 'body', e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <button className="s2-add-clause-btn" onClick={addClause}>
                  <Plus size={14} />
                  Add Clause
                </button>
              </div>
            </div>

            {/* Tab: Page */}
            <div className={`s2-tab-panel${activeTab === 'page' ? ' active' : ''}`}>
              <div className="s2-form-body">
                <div className="s2-section-label">Paper &amp; Margins</div>

                <div className="s2-label" style={{ marginBottom: 10 }}>Paper Size</div>
                <div className="paper-opts">
                  <div
                    className={`paper-opt${agreement.pageConfig.paperSize === 'a4' ? ' selected' : ''}`}
                    onClick={() => updatePageConfig({ paperSize: 'a4' })}
                  >
                    <div className="paper-opt-icon"><File size={20} /></div>
                    <div className="paper-opt-name">A4</div>
                    <div className="paper-opt-size">210 &times; 297mm</div>
                  </div>
                  <div
                    className={`paper-opt${agreement.pageConfig.paperSize === 'letter' ? ' selected' : ''}`}
                    onClick={() => updatePageConfig({ paperSize: 'letter' })}
                  >
                    <div className="paper-opt-icon"><FileUp size={20} /></div>
                    <div className="paper-opt-name">Letter</div>
                    <div className="paper-opt-size">216 &times; 279mm</div>
                  </div>
                </div>

                <div className="s2-section-label" style={{ marginTop: 20 }}>Margins (mm)</div>
                <SliderRow label="Top" value={agreement.pageConfig.marginTop} min={10} max={40} suffix="mm" onChange={(v) => updatePageConfig({ marginTop: v })} />
                <SliderRow label="Bottom" value={agreement.pageConfig.marginBottom} min={10} max={40} suffix="mm" onChange={(v) => updatePageConfig({ marginBottom: v })} />
                <SliderRow label="Left" value={agreement.pageConfig.marginLeft} min={15} max={40} suffix="mm" onChange={(v) => updatePageConfig({ marginLeft: v })} />
                <SliderRow label="Right" value={agreement.pageConfig.marginRight} min={15} max={40} suffix="mm" onChange={(v) => updatePageConfig({ marginRight: v })} />

                <div className="s2-section-label" style={{ marginTop: 20 }}>Font Scale</div>
                <SliderRow label="Scale" value={agreement.pageConfig.fontScale} min={85} max={115} suffix="%" onChange={(v) => updatePageConfig({ fontScale: v })} />
                <div className="s2-hint">Adjusts the relative size of all text in the generated PDF. 100% is standard.</div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live document preview */}
          <div className="s2-preview-col">
            <div className="s2-preview-header">
              <div className="s2-preview-title">
                <Eye size={13} />
                Live Preview
                <div className="live-dot" />
              </div>
              <div className="s2-preview-badge">
                {agreement.agreementMode === 'BUILDER_FULL' ? 'Full Workflow' : 'Track Only'}
              </div>
            </div>
            <div className="s2-preview-scroll">
              <DocumentPreview
                workspaceName={workspace.organisationName || 'Your Workspace'}
                tagline={agreement.tagline}
                jurisdiction={agreement.jurisdiction}
                clauses={agreement.clauses}
              />
            </div>
          </div>
        </div>

        <StepFooter onBack={handleBackToPicker} onNext={handleSaveBuilder} nextVariant="emerald" saving={saving} />
      </StepPanel>
    )
  }

  return <StepPanel active={active}><div /></StepPanel>
}

/* ── Slider Row ── */
function SliderRow({ label, value, min, max, suffix, onChange }: {
  label: string; value: number; min: number; max: number; suffix: string; onChange: (v: number) => void
}) {
  return (
    <div className="slider-row">
      <span className="slider-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="slider-val">{value}{suffix}</span>
    </div>
  )
}

/* ── Document Preview ── */
function DocumentPreview({
  workspaceName,
  tagline,
  jurisdiction,
  clauses,
}: {
  workspaceName: string
  tagline: string
  jurisdiction: string
  clauses: ClauseData[]
}) {
  const renderedClauses = useMemo(() => {
    return clauses
      .filter(c => c.title.trim() && c.body.trim())
      .map(c => {
        let body = c.body
        if (jurisdiction.trim()) {
          body = body.replace(/\{\{governing_law_jurisdiction\}\}/g, jurisdiction)
        }
        return { id: c.id, title: c.title, body }
      })
  }, [clauses, jurisdiction])

  return (
    <div className="s2-doc">
      {/* Header */}
      <div className="s2d-header">
        <div className="s2d-brand">
          <div className="s2d-logo-box">
            <FileText size={16} color="rgba(255,255,255,0.7)" />
          </div>
          <div>
            <div className="s2d-ws-name">{workspaceName}</div>
            {tagline.trim() && <div className="s2d-tagline">{tagline}</div>}
          </div>
        </div>
        <div className="s2d-ref">
          <div className="s2d-ref-label">Reference</div>
          <div className="s2d-ref-val"><span className="s2d-token">{'{{loan_code}}'}</span></div>
        </div>
      </div>

      {/* Title block */}
      <div className="s2d-title-block">
        <div className="s2d-doc-title">Private Loan Agreement</div>
        <div className="s2d-doc-sub">
          <span className="s2d-token">{'{{loan_code}}'}</span> &nbsp;|&nbsp;
          Interest Model: <span className="s2d-token">{'{{interest_model}}'}</span> &nbsp;|&nbsp;
          Date: <span className="s2d-token">{'{{agreement_date}}'}</span>
        </div>
      </div>

      {/* Section 1: Parties */}
      <div className="s2d-section-head">1. Parties to this Agreement</div>
      <div className="s2d-parties">
        <div className="s2d-party">
          <div className="s2d-party-role">Investor / Lender</div>
          <div className="s2d-party-row"><strong><span className="s2d-token">{'{{investor_full_name}}'}</span></strong></div>
          <div className="s2d-party-row">ID: <span className="s2d-token">{'{{investor_id_number}}'}</span></div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{investor_address}}'}</span></div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{investor_email}}'}</span></div>
        </div>
        <div className="s2d-party">
          <div className="s2d-party-role">Borrower</div>
          <div className="s2d-party-row"><strong>{workspaceName}</strong></div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{owner_name}}'}</span></div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{owner_address}}'}</span></div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{owner_email}}'}</span></div>
        </div>
      </div>

      {/* Section 1.1: Investor Next of Kin */}
      <div className="s2d-section-head">1.1 Investor Next of Kin</div>
      <div className="s2d-nok">
        <div className="s2d-nok-row">
          <span className="s2d-nok-label">Full Name</span>
          <span className="s2d-token">{'{{investor_next_of_kin_name}}'}</span>
        </div>
        <div className="s2d-nok-row">
          <span className="s2d-nok-label">Relationship</span>
          <span className="s2d-token">{'{{investor_next_of_kin_relationship}}'}</span>
        </div>
        <div className="s2d-nok-row">
          <span className="s2d-nok-label">Contact</span>
          <span className="s2d-token">{'{{investor_next_of_kin_contact}}'}</span>
        </div>
      </div>

      {/* Section 2: Loan Terms */}
      <div className="s2d-section-head">2. Loan Terms</div>
      <div className="s2d-terms-grid">
        <div><div className="s2d-term-label">Principal</div><div className="s2d-term-val"><span className="s2d-token">{'{{principal_amount}}'}</span></div></div>
        <div><div className="s2d-term-label">Interest Rate</div><div className="s2d-term-val"><span className="s2d-token">{'{{interest_rate}}'}</span></div></div>
        <div><div className="s2d-term-label">Effective Rate</div><div className="s2d-term-val"><span className="s2d-token">{'{{effective_rate}}'}</span></div></div>
        <div><div className="s2d-term-label">Maturity Amount</div><div className="s2d-term-val"><span className="s2d-token">{'{{maturity_amount}}'}</span></div></div>
        <div><div className="s2d-term-label">Maturity Date</div><div className="s2d-term-val"><span className="s2d-token">{'{{maturity_date}}'}</span></div></div>
        <div><div className="s2d-term-label">Monthly Repayment</div><div className="s2d-term-val"><span className="s2d-token">{'{{monthly_repayment}}'}</span></div></div>
        <div><div className="s2d-term-label">Disbursement Date</div><div className="s2d-term-val"><span className="s2d-token">{'{{disbursement_date}}'}</span></div></div>
        <div><div className="s2d-term-label">Tenor</div><div className="s2d-term-val"><span className="s2d-token">{'{{tenor_months}}'}</span> months</div></div>
        <div><div className="s2d-term-label">Currency</div><div className="s2d-term-val"><span className="s2d-token">{'{{currency}}'}</span></div></div>
      </div>

      {/* Section 3: Repayment Schedule */}
      <div className="s2d-section-head">3. Repayment Schedule (Summary)</div>
      <div className="s2d-sched-note">First 3 periods shown. Full schedule in Appendix A.</div>
      <table className="s2d-table">
        <thead><tr><th>#</th><th>Due Date</th><th>Amount</th><th>Balance</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>1</td><td><span className="s2d-token">{'{{due_date_1}}'}</span></td><td><span className="s2d-token">{'{{amount_1}}'}</span></td><td><span className="s2d-token">{'{{balance_1}}'}</span></td><td><span className="s2d-status">Pending</span></td></tr>
          <tr><td>2</td><td><span className="s2d-token">{'{{due_date_2}}'}</span></td><td><span className="s2d-token">{'{{amount_2}}'}</span></td><td><span className="s2d-token">{'{{balance_2}}'}</span></td><td><span className="s2d-status">Pending</span></td></tr>
          <tr><td>3</td><td><span className="s2d-token">{'{{due_date_3}}'}</span></td><td><span className="s2d-token">{'{{amount_3}}'}</span></td><td><span className="s2d-token">{'{{balance_3}}'}</span></td><td><span className="s2d-status">Pending</span></td></tr>
          <tr className="s2d-more-row"><td colSpan={5}>&darr; Continued in Appendix A &middot; <span className="s2d-token">{'{{repayment_periods}}'}</span> periods total</td></tr>
        </tbody>
      </table>

      {/* Section 4: Terms & Conditions */}
      <div className="s2d-section-head">4. Terms &amp; Conditions</div>
      <div className="s2d-terms-body">
        <ol className="s2d-clauses">
          {renderedClauses.length > 0 ? (
            renderedClauses.map((c) => (
              <li key={c.id}>
                <strong>{c.title}.</strong> {c.body}
              </li>
            ))
          ) : (
            <li className="s2d-clause-placeholder">&mdash; Clauses will appear here as you fill them in &mdash;</li>
          )}
        </ol>
      </div>

      {/* Page break */}
      <div className="s2d-page-break">&mdash; Page 2 &mdash;</div>

      {/* Execution & Signatures */}
      <div className="s2d-section-head">Execution &amp; Signatures</div>
      <div className="s2d-signature-block">
        <div className="s2d-sig">
          <div className="s2d-sig-role">Investor / Lender</div>
          <div className="s2d-sig-line"><span className="s2d-token">{'{{investor_full_name}}'}</span></div>
        </div>
        <div className="s2d-sig">
          <div className="s2d-sig-role">Witness</div>
          <div className="s2d-sig-line"><span className="s2d-token">{'{{witness_name}}'}</span></div>
        </div>
        <div className="s2d-sig">
          <div className="s2d-sig-role">Borrower</div>
          <div className="s2d-sig-line">{workspaceName}</div>
        </div>
      </div>

      {/* Appendix A */}
      <div className="s2d-appendix-head">Appendix A &mdash; Full Repayment Schedule</div>
      <div className="s2d-sched-note">
        All <span className="s2d-token">{'{{repayment_periods}}'}</span> periods &middot;{' '}
        <span className="s2d-token">{'{{disbursement_date}}'}</span> &rarr;{' '}
        <span className="s2d-token">{'{{maturity_date}}'}</span> &middot;{' '}
        Currency: <span className="s2d-token">{'{{currency}}'}</span>
      </div>
      <table className="s2d-table">
        <thead><tr><th>#</th><th>Due Date</th><th>Expected</th><th>Actual</th><th>Variance</th><th>Balance</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td colSpan={7} style={{ textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', padding: 14 }}>Auto-generated from loan terms at generation time</td></tr>
        </tbody>
      </table>
    </div>
  )
}
