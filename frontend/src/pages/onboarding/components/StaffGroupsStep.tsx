import { useState, useCallback } from 'react'
import { useOnboardingStore, type StaffGroup } from '@/stores/onboarding.store'
import StepPanel, { StepFooter } from './StepPanel'

const INVESTOR_PRESETS = ['Basic', 'Contact', 'Profile', 'Full']
const LOAN_PRESETS = ['Reference', 'Summary', 'Standard', 'Full']

const PRESET_DESCRIPTIONS: Record<string, Record<string, string>> = {
  investor: {
    Basic: 'Name and investor code only.',
    Contact: 'Name, investor code, email, phone. Hides ID number, bank details, and address.',
    Profile: 'All contact fields + nationality, date of birth, and physical address. Hides bank details.',
    Full: 'All investor fields including bank account number, tax ID, and all compliance data.',
  },
  loan: {
    Reference: 'Loan code and status only.',
    Summary: 'Loan code, status, principal amount, and maturity date.',
    Standard: 'Loan code, status, principal, interest rate, repayment schedule, due dates. Hides effective rate and bank references.',
    Full: 'All loan fields including effective rate, exchange rate at disbursement, and bank references.',
  },
}

const PERMISSIONS = [
  { section: 'Investor Management', items: [
    { key: 'view_investors', label: 'View investor profiles', desc: 'Access to investors assigned to them' },
    { key: 'create_edit_investors', label: 'Create & edit investor profiles', desc: 'Onboard and update investor details' },
  ]},
  { section: 'Loan Management', items: [
    { key: 'view_loans', label: 'View loans', desc: 'Read access to assigned loan agreements' },
    { key: 'create_edit_loans', label: 'Create & edit loan agreements', desc: 'Draft loans and update terms pre-activation' },
  ]},
  { section: 'Payments & Tasks', items: [
    { key: 'record_payments', label: 'Record payments', desc: 'Log repayments against loan schedules' },
    { key: 'approve_payments', label: 'Approve payments', desc: 'Reconcile and approve recorded payments' },
    { key: 'view_manage_tasks', label: 'View & manage tasks', desc: 'Access assigned repayment tasks' },
  ]},
  { section: 'Reporting', items: [
    { key: 'view_reports', label: 'View reports', desc: 'Access portfolio and repayment reports' },
    { key: 'export_data', label: 'Export data', desc: 'Download CSV for assigned portfolio' },
  ]},
]

interface Props {
  active: boolean
  onNext: () => void
  onBack: () => void
  onSkip: () => void
}

export default function StaffGroupsStep({ active, onNext, onBack, onSkip }: Props) {
  const { staffGroups, setStaffGroups } = useOnboardingStore()
  const [activeGroupIdx, setActiveGroupIdx] = useState(0)

  const activeGroup = staffGroups[activeGroupIdx]

  const updateGroup = useCallback((idx: number, updates: Partial<StaffGroup>) => {
    setStaffGroups(staffGroups.map((g, i) => i === idx ? { ...g, ...updates } : g))
  }, [staffGroups, setStaffGroups])

  const togglePermission = useCallback((key: string) => {
    const perms = { ...activeGroup.permissions, [key]: !activeGroup.permissions[key] }
    updateGroup(activeGroupIdx, { permissions: perms })
  }, [activeGroup, activeGroupIdx, updateGroup])

  const addNewGroup = useCallback(() => {
    const newGroup: StaffGroup = {
      name: `Group ${staffGroups.length + 1}`,
      permissions: Object.fromEntries(Object.keys(staffGroups[0].permissions).map(k => [k, false])),
      investorFieldPreset: 'Basic',
      loanFieldPreset: 'Reference',
    }
    setStaffGroups([...staffGroups, newGroup])
    setActiveGroupIdx(staffGroups.length)
  }, [staffGroups, setStaffGroups])

  if (!activeGroup) return null

  return (
    <StepPanel active={active}>
      <div className="ob-panel-body">
        <div className="ob-panel-eyebrow">Step 3 of 4 &middot; Optional</div>
        <div className="ob-panel-title">Staff Groups &amp; Permissions</div>
        <div className="ob-panel-desc">
          Define what each group of staff can access &mdash; feature-level permissions and
          fine-grained control over which investor and loan fields each group can see.
        </div>

        <div className="ob-group-builder">
          <div className="ob-group-builder-header">
            <div className="ob-group-tabs">
              {staffGroups.map((g, i) => (
                <button
                  key={i}
                  className={`ob-gtab ${i === activeGroupIdx ? 'active' : ''}`}
                  onClick={() => setActiveGroupIdx(i)}
                >
                  {g.name}
                </button>
              ))}
              <button className="ob-gtab" onClick={addNewGroup}>+ New Group</button>
            </div>
          </div>

          <div className="ob-group-body">
            <div className="ob-group-name-row">
              <input
                className="ob-form-input"
                type="text"
                value={activeGroup.name}
                onChange={(e) => updateGroup(activeGroupIdx, { name: e.target.value })}
              />
              {activeGroupIdx < 2 && <span className="ob-badge ob-badge-slate">Default group</span>}
            </div>

            {PERMISSIONS.map((section) => (
              <div key={section.section}>
                <div className="ob-perm-section-title">{section.section}</div>
                {section.items.map((perm) => (
                  <div key={perm.key} className="ob-perm-row">
                    <div className="ob-perm-row-left">
                      <h5>{perm.label}</h5>
                      <p>{perm.desc}</p>
                    </div>
                    <div className="ob-perm-row-right">
                      <label className="ob-toggle">
                        <input
                          type="checkbox"
                          checked={activeGroup.permissions[perm.key] || false}
                          onChange={() => togglePermission(perm.key)}
                        />
                        <span className="ob-toggle-track" />
                      </label>
                    </div>
                  </div>
                ))}

                {/* Field visibility presets for investor & loan sections */}
                {section.section === 'Investor Management' && (
                  <>
                    <div className="ob-perm-row-preset">
                      <div className="ob-perm-row-left">
                        <h5>Investor field visibility</h5>
                        <p>Controls which investor fields are visible</p>
                      </div>
                      <div className="ob-perm-row-right">
                        <div className="ob-field-preset">
                          {INVESTOR_PRESETS.map((p) => (
                            <button
                              key={p}
                              className={`ob-fp-opt ${activeGroup.investorFieldPreset === p ? 'active' : ''}`}
                              onClick={() => updateGroup(activeGroupIdx, { investorFieldPreset: p })}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="ob-preset-desc">
                      <strong>{activeGroup.investorFieldPreset}</strong>: {PRESET_DESCRIPTIONS.investor[activeGroup.investorFieldPreset]}
                    </div>
                  </>
                )}

                {section.section === 'Loan Management' && (
                  <>
                    <div className="ob-perm-row-preset">
                      <div className="ob-perm-row-left">
                        <h5>Loan field visibility</h5>
                        <p>Controls which loan data fields are visible</p>
                      </div>
                      <div className="ob-perm-row-right">
                        <div className="ob-field-preset">
                          {LOAN_PRESETS.map((p) => (
                            <button
                              key={p}
                              className={`ob-fp-opt ${activeGroup.loanFieldPreset === p ? 'active' : ''}`}
                              onClick={() => updateGroup(activeGroupIdx, { loanFieldPreset: p })}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="ob-preset-desc">
                      <strong>{activeGroup.loanFieldPreset}</strong>: {PRESET_DESCRIPTIONS.loan[activeGroup.loanFieldPreset]}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="ob-upsell-banner">
          <span style={{ fontSize: 15, flexShrink: 0 }}>{'\u2B50'}</span>
          <span>
            <strong>Max Plan:</strong> Unlock field-by-field overrides &mdash; e.g. hide bank account
            numbers from Loan Officers even within the Full preset.{' '}
            <a href="#" style={{ color: 'var(--ob-blue-600)', fontWeight: 600 }}>Upgrade to Max &rarr;</a>
          </span>
        </div>
      </div>

      <StepFooter onBack={onBack} onSkip={onSkip} onNext={onNext} />
    </StepPanel>
  )
}
