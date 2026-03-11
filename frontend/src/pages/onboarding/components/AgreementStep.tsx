import { useState, useCallback, useMemo } from 'react'
import {
  PenLine, Lightbulb, Upload, FileText, MapPin,
  ArrowLeft, ChevronDown, Eye, Check,
} from 'lucide-react'
import { useOnboardingStore, type ClauseData } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'

/* ── Default clause definitions ── */
const DEFAULT_CLAUSES: { n: number; label: string; required: boolean; defaultTitle: string; defaultBody: string }[] = [
  { n: 1, label: 'Purpose of Loan', required: true, defaultTitle: 'Purpose of Loan', defaultBody: "The Investor agrees to advance the Principal Amount to the Borrower for the purpose of the Borrower's business and investment activities." },
  { n: 2, label: 'Repayment Obligation', required: true, defaultTitle: 'Repayment Obligation', defaultBody: 'The Borrower unconditionally agrees to repay the Maturity Amount per the schedule in Section 3.' },
  { n: 3, label: 'Late Payment Penalty', required: true, defaultTitle: 'Late Payment Penalty', defaultBody: 'If any instalment is not received by its due date, a late fee of 2% of the overdue amount per month applies.' },
  { n: 4, label: 'Default', required: true, defaultTitle: 'Default', defaultBody: 'An event of default occurs if any instalment is unpaid for more than 14 days. On default, the full outstanding amount becomes immediately due.' },
  { n: 5, label: 'Early Repayment', required: false, defaultTitle: 'Early Repayment', defaultBody: "The Borrower may repay the outstanding balance in full at any time before the Maturity Date on 7 calendar days' written notice." },
  { n: 6, label: 'Confidentiality', required: false, defaultTitle: 'Confidentiality', defaultBody: 'Each Party shall keep the terms of this Agreement strictly confidential.' },
  { n: 7, label: 'Representations', required: false, defaultTitle: 'Representations & Warranties', defaultBody: 'Each Party warrants that it has full legal capacity to enter this Agreement.' },
  { n: 8, label: 'Amendments', required: false, defaultTitle: 'Amendments', defaultBody: 'No amendment to this Agreement is valid unless made in writing and signed by both Parties.' },
  { n: 9, label: 'Next of Kin', required: false, defaultTitle: 'Next of Kin', defaultBody: 'The Investor nominates {{investor_next_of_kin_name}} ({{investor_next_of_kin_relationship}}), contactable at {{investor_next_of_kin_contact}}, as next of kin. In the event of the Investor\'s death or incapacity, all rights and obligations under this Agreement shall pass to the nominated next of kin, who shall be entitled to receive all outstanding payments due under this Agreement.' },
  { n: 10, label: 'Governing Law', required: true, defaultTitle: 'Governing Law & Jurisdiction', defaultBody: 'This Agreement is governed by the laws of {{governing_law_jurisdiction}}.' },
  { n: 11, label: 'Entire Agreement', required: true, defaultTitle: 'Entire Agreement', defaultBody: 'This Agreement constitutes the entire agreement between the Parties.' },
]

const MERGE_TOKENS = [
  '{{investor_full_name}}', '{{investor_id_number}}', '{{loan_code}}',
  '{{principal_amount}}', '{{interest_rate}}', '{{effective_rate}}',
  '{{maturity_date}}', '{{maturity_amount}}', '{{monthly_repayment}}',
  '{{disbursement_date}}', '{{currency}}', '{{agreement_date}}',
  '{{workspace_name}}', '{{witness_name}}',
  '{{investor_next_of_kin_name}}', '{{investor_next_of_kin_contact}}',
  '{{investor_next_of_kin_relationship}}',
]

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
}

export default function AgreementStep({ active, onNext, onBack }: Props) {
  const { agreement, setAgreement, workspace } = useOnboardingStore()
  const [subView, setSubView] = useState<'picker' | 'editor'>(
    agreement.starterTemplate === 'blank' && Object.keys(agreement.clauses).length > 0
      ? 'editor'
      : 'picker'
  )
  const [openClause, setOpenClause] = useState<number | null>(1)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)

  const copyToken = useCallback((token: string) => {
    navigator.clipboard?.writeText(token).catch(() => {})
    setCopiedToken(token)
    setTimeout(() => setCopiedToken(null), 1200)
  }, [])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAgreement({ mode: 'upload', uploadedFile: file, uploadedFileName: file.name })
    }
  }, [setAgreement])

  const handleSelectBlankTemplate = useCallback(() => {
    const existingClauses = agreement.clauses
    const hasExisting = Object.keys(existingClauses).length > 0
    const clauses: Record<number, ClauseData> = hasExisting
      ? existingClauses
      : Object.fromEntries(
          DEFAULT_CLAUSES.map((c) => [c.n, { title: c.defaultTitle, body: c.defaultBody }])
        )
    setAgreement({ mode: 'starter', starterTemplate: 'blank', clauses })
    setSubView('editor')
  }, [agreement.clauses, setAgreement])

  const handleBackToPicker = useCallback(() => {
    setSubView('picker')
  }, [])

  const getClause = useCallback(
    (n: number): ClauseData => {
      return agreement.clauses[n] ?? { title: '', body: '' }
    },
    [agreement.clauses]
  )

  const setClause = useCallback(
    (n: number, field: 'title' | 'body', value: string) => {
      const current = agreement.clauses[n] ?? { title: '', body: '' }
      setAgreement({
        clauses: { ...agreement.clauses, [n]: { ...current, [field]: value } },
      })
    },
    [agreement.clauses, setAgreement]
  )

  const clauseStatus = useCallback(
    (n: number): 'done' | 'empty' => {
      const c = getClause(n)
      return c.title.trim() && c.body.trim() ? 'done' : 'empty'
    },
    [getClause]
  )

  /* ── Editor sub-view (split panel) ── */
  if (active && subView === 'editor') {
    return (
      <StepPanel active={active}>
        <div className="s2-split">
          {/* LEFT: Variable form */}
          <div className="s2-form-col">
            <div className="s2-form-header">
              <button className="s2-back-btn" onClick={handleBackToPicker}>
                <ArrowLeft size={14} />
                Back to template selection
              </button>
              <div>
                <div className="s2-form-eyebrow">Configure Template</div>
                <div className="s2-form-title">Define Variables &amp; Clauses</div>
                <div className="s2-form-sub">
                  Pre-filled with defaults. Edit as needed. Tokens like{' '}
                  <span className="s2-auto-chip">{'{{variable}}'}</span> are auto-replaced.
                </div>
              </div>
            </div>

            <div className="s2-form-body">
              {/* Workspace Settings */}
              <div className="s2-section-label">Workspace Settings</div>

              <div className="s2-field">
                <label className="s2-label">
                  Tagline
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
                <div className="s2-hint">Appears in the document header beneath your workspace name.</div>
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
                  placeholder="e.g. Zimbabwe, England and Wales"
                  value={agreement.jurisdiction}
                  onChange={(e) => setAgreement({ jurisdiction: e.target.value })}
                />
              </div>

              {/* Clauses */}
              <div className="s2-section-label" style={{ marginTop: 24 }}>
                Terms &amp; Conditions &mdash; Clauses
              </div>
              <div className="s2-section-sub">
                Required clauses (1&ndash;4, 10&ndash;11) are pre-filled but editable.
                Optional clauses can be modified or left blank to omit.
              </div>

              <div className="s2-clause-list">
                {DEFAULT_CLAUSES.map((def) => {
                  const clause = getClause(def.n)
                  const isOpen = openClause === def.n
                  const status = clauseStatus(def.n)
                  return (
                    <div key={def.n} className={`s2-clause${isOpen ? ' open' : ''}`}>
                      <div className="s2-clause-head" onClick={() => setOpenClause(isOpen ? null : def.n)}>
                        <div className={`s2-clause-num ${def.required ? 'req' : 'opt'}`}>{def.n}</div>
                        <div className="s2-clause-title-row">
                          <div className="s2-clause-label">{clause.title || def.label}</div>
                          <div className={`s2-clause-status ${status}`}>
                            {status === 'done' ? (
                              <><Check size={10} /> Complete</>
                            ) : (
                              def.required ? 'Required' : 'Optional'
                            )}
                          </div>
                        </div>
                        <ChevronDown size={13} className="s2-clause-chevron" />
                      </div>
                      <div className="s2-clause-body">
                        <div className="s2-field">
                          <label className="s2-label">
                            Title
                            <span className={`s2-badge ${def.required ? 'req' : 'opt'}`}>
                              {def.required ? 'Required' : 'Optional'}
                            </span>
                          </label>
                          <input
                            type="text"
                            className="s2-input"
                            value={clause.title}
                            onChange={(e) => setClause(def.n, 'title', e.target.value)}
                          />
                        </div>
                        <div className="s2-field">
                          <label className="s2-label">Body</label>
                          <textarea
                            className="s2-textarea"
                            rows={3}
                            value={clause.body}
                            onChange={(e) => setClause(def.n, 'body', e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="s2-clause-tip">
                <Lightbulb size={13} />
                You can add more custom clauses later from the template editor
              </div>
            </div>
          </div>

          {/* RIGHT: Live preview */}
          <div className="s2-preview-col">
            <div className="s2-preview-header">
              <div className="s2-preview-title">
                <Eye size={13} />
                Live Preview
              </div>
              <div className="s2-preview-badge">Blank Template</div>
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

        <StepFooter onBack={handleBackToPicker} onNext={onNext} />
      </StepPanel>
    )
  }

  /* ── Picker view (default) ── */
  return (
    <StepPanel active={active}>
      <div className="ob-panel-body">
        <div className="ob-panel-eyebrow">Step 2 of 4 &middot; Required</div>
        <div className="ob-panel-title">Agreement Template</div>
        <div className="ob-panel-desc">
          Set up the loan agreement template used when creating new loans.
          RepayIntel auto-fills investor and loan data using merge tokens.
        </div>

        <div className="ob-info-box">
          <Lightbulb size={15} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            Tokens like <strong>{'{{investor_name}}'}</strong> are automatically replaced with
            real data when you generate an agreement. Edit your template anytime in Settings.
          </span>
        </div>

        {/* Two options: blank template or upload */}
        <div className="ob-agreement-choices">
          <div
            className={`ob-agreement-choice ${agreement.mode === 'starter' ? 'selected' : ''}`}
            onClick={handleSelectBlankTemplate}
          >
            <div className="ob-agreement-choice-icon">
              <PenLine size={28} />
            </div>
            <div className="ob-agreement-choice-name">Blank Template</div>
            <div className="ob-agreement-choice-desc">
              Start with pre-filled clauses covering standard loan terms.
              Customise titles, body text, and add your own variables.
            </div>
            <div className="ob-agreement-choice-badge">Recommended</div>
          </div>

          <label className={`ob-agreement-choice ${agreement.mode === 'upload' ? 'selected' : ''}`}>
            <input type="file" accept=".docx,.pdf" style={{ display: 'none' }} onChange={handleFileChange} />
            <div className="ob-agreement-choice-icon upload">
              <Upload size={28} />
            </div>
            <div className="ob-agreement-choice-name">Upload Your Own</div>
            <div className="ob-agreement-choice-desc">
              Upload an existing DOCX or PDF template.
              Use <strong>{'{{token}}'}</strong> placeholders for auto-fill.
            </div>
            <div className="ob-agreement-choice-badge">DOCX or PDF &middot; Max 10MB</div>
          </label>
        </div>

        {/* Show uploaded file info */}
        {agreement.mode === 'upload' && agreement.uploadedFileName && (
          <div className="ob-upload-result">
            <FileText size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <div className="ob-upload-result-info">
              <div className="ob-upload-result-name">{agreement.uploadedFileName}</div>
              <div className="ob-upload-result-hint">Click the upload card above to replace</div>
            </div>
          </div>
        )}

        {/* Merge tokens (shown when upload is selected) */}
        {agreement.mode === 'upload' && (
          <>
            <div className="ob-info-box" style={{ marginTop: 20 }}>
              <MapPin size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                After uploading, RepayIntel detects merge token placeholders in your document.
                Use <strong>{'{{token_name}}'}</strong> format in your file.
              </span>
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--ob-text-label)', fontWeight: 600, marginBottom: 8 }}>
              Supported merge tokens:
            </div>
            <TokenList tokens={MERGE_TOKENS} copiedToken={copiedToken} onCopy={copyToken} />
          </>
        )}
      </div>

      <StepFooter onBack={onBack} onNext={onNext} />
    </StepPanel>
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
  clauses: Record<number, ClauseData>
}) {
  const renderedClauses = useMemo(() => {
    return DEFAULT_CLAUSES.map((def) => {
      const c = clauses[def.n]
      if (!c || !c.title.trim() || !c.body.trim()) return null
      let body = c.body
      if (jurisdiction.trim()) {
        body = body.replace(/\{\{governing_law_jurisdiction\}\}/g, jurisdiction)
      }
      return { n: def.n, title: c.title, body }
    }).filter(Boolean)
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
        <div className="s2d-doc-title">Loan Agreement</div>
        <div className="s2d-doc-sub">
          <span className="s2d-token">{'{{loan_code}}'}</span> |{' '}
          <span className="s2d-token">{'{{agreement_date}}'}</span>
        </div>
      </div>

      {/* Parties */}
      <div className="s2d-section-head">1. Parties</div>
      <div className="s2d-parties">
        <div className="s2d-party">
          <div className="s2d-party-role">Investor / Lender</div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{investor_full_name}}'}</span></div>
          <div className="s2d-party-row"><span className="s2d-token">{'{{investor_id_number}}'}</span></div>
        </div>
        <div className="s2d-party">
          <div className="s2d-party-role">Borrower</div>
          <div className="s2d-party-row">{workspaceName}</div>
        </div>
      </div>

      {/* Investor Next of Kin */}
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

      {/* Loan Terms */}
      <div className="s2d-section-head">2. Loan Terms</div>
      <div className="s2d-terms-grid">
        <div className="s2d-term"><div className="s2d-term-label">Principal</div><div className="s2d-term-val"><span className="s2d-token">{'{{principal_amount}}'}</span></div></div>
        <div className="s2d-term"><div className="s2d-term-label">Interest Rate</div><div className="s2d-term-val"><span className="s2d-token">{'{{interest_rate}}'}</span></div></div>
        <div className="s2d-term"><div className="s2d-term-label">Maturity Date</div><div className="s2d-term-val"><span className="s2d-token">{'{{maturity_date}}'}</span></div></div>
        <div className="s2d-term"><div className="s2d-term-label">Monthly Repayment</div><div className="s2d-term-val"><span className="s2d-token">{'{{monthly_repayment}}'}</span></div></div>
        <div className="s2d-term"><div className="s2d-term-label">Currency</div><div className="s2d-term-val"><span className="s2d-token">{'{{currency}}'}</span></div></div>
      </div>

      {/* Repayment Schedule */}
      <div className="s2d-section-head">3. Repayment Schedule</div>
      <table className="s2d-table">
        <thead><tr><th>#</th><th>Due Date</th><th>Amount</th><th>Balance</th></tr></thead>
        <tbody>
          <tr><td>1</td><td className="s2d-token-cell">{'{{due_date_1}}'}</td><td className="s2d-token-cell">{'{{amount_1}}'}</td><td className="s2d-token-cell">{'{{balance_1}}'}</td></tr>
          <tr><td>2</td><td className="s2d-token-cell">{'{{due_date_2}}'}</td><td className="s2d-token-cell">{'{{amount_2}}'}</td><td className="s2d-token-cell">{'{{balance_2}}'}</td></tr>
        </tbody>
      </table>

      {/* Terms & Conditions */}
      <div className="s2d-section-head">4. Terms &amp; Conditions</div>
      <ol className="s2d-clauses">
        {renderedClauses.length > 0 ? (
          renderedClauses.map((c) => (
            <li key={c!.n}>
              <strong>{c!.title}.</strong> {c!.body}
            </li>
          ))
        ) : (
          <li className="s2d-clause-placeholder">&mdash; Your clauses will appear here as you fill them in &mdash;</li>
        )}
      </ol>

      {/* Signatories */}
      <div className="s2d-section-head">5. Signatories</div>
      <div className="s2d-signatories">
        <div className="s2d-sig-block">
          <div className="s2d-sig-role">Investor / Lender</div>
          <div className="s2d-sig-line" />
          <div className="s2d-sig-label">
            <span className="s2d-token">{'{{investor_full_name}}'}</span>
          </div>
          <div className="s2d-sig-meta">
            Date: <span className="s2d-token">{'{{agreement_date}}'}</span>
          </div>
        </div>
        <div className="s2d-sig-block">
          <div className="s2d-sig-role">Borrower</div>
          <div className="s2d-sig-line" />
          <div className="s2d-sig-label">{workspaceName}</div>
          <div className="s2d-sig-meta">
            Date: <span className="s2d-token">{'{{agreement_date}}'}</span>
          </div>
        </div>
        <div className="s2d-sig-block">
          <div className="s2d-sig-role">Witness</div>
          <div className="s2d-sig-line" />
          <div className="s2d-sig-label">
            <span className="s2d-token">{'{{witness_name}}'}</span>
          </div>
          <div className="s2d-sig-meta">
            Date: <span className="s2d-token">{'{{agreement_date}}'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Token list (for upload tab) ── */
function TokenList({ tokens, copiedToken, onCopy }: { tokens: string[]; copiedToken: string | null; onCopy: (t: string) => void }) {
  return (
    <div className="ob-token-list">
      {tokens.map((t) => (
        <span
          key={t}
          className="ob-token-chip"
          onClick={() => onCopy(t)}
          style={copiedToken === t ? { background: 'var(--ob-emerald-50)', borderColor: 'var(--ob-emerald-500)', color: 'var(--ob-emerald-600)' } : undefined}
        >
          {copiedToken === t ? 'Copied!' : t}
        </span>
      ))}
    </div>
  )
}
