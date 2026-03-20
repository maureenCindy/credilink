import { ClipboardList, Clock, Users, Lock, Eye } from 'lucide-react'

const PROBLEM_ICONS = [ClipboardList, Clock, Eye, Users, Lock]

export default function ProblemSection() {
  return (
    <section id="problem">
      <div className="container">
        <div className="problem-header reveal">
          <div className="section-tag"><span className="tag tag-light">The Problem</span></div>
          <h2 className="problem-title">Loan obligations are hard to manage.<br/>The cost of getting it <em>wrong is even harder.</em></h2>
          <p className="problem-subtitle">Most borrowers — individuals and businesses alike — manage their repayment obligations across spreadsheets, WhatsApp messages, and memory. That's a liability.</p>
        </div>

        <div className="problem-grid">
          <div className="problem-visual reveal">
            <div className="spreadsheet-card" style={{ marginBottom: 16 }}>
              <div className="sheet-header">
                <div className="sheet-header-dot" style={{ background: '#ef4444' }} />
                <div className="sheet-header-dot" style={{ background: '#f59e0b' }} />
                <div className="sheet-header-dot" style={{ background: '#22c55e' }} />
                <span style={{ fontSize: 11, color: '#64748b', marginLeft: 4 }}>loans_tracker_FINAL_v3.xlsx</span>
              </div>
              <div className="sheet-row head">
                <div className="sheet-cell">Investor</div>
                <div className="sheet-cell">Loan</div>
                <div className="sheet-cell">Principal</div>
                <div className="sheet-cell">Due Date</div>
                <div className="sheet-cell">Status</div>
              </div>
              <div className="sheet-row">
                <div className="sheet-cell">Doe J.</div>
                <div className="sheet-cell">LNMH090224</div>
                <div className="sheet-cell">$34,000</div>
                <div className="sheet-cell">28 Feb 25</div>
                <div className="sheet-cell red">OVERDUE?</div>
              </div>
              <div className="sheet-row">
                <div className="sheet-cell">Ncube T.</div>
                <div className="sheet-cell">LNMV150424</div>
                <div className="sheet-cell">$45,000</div>
                <div className="sheet-cell">03 Jul 25</div>
                <div className="sheet-cell green">Active</div>
              </div>
              <div className="sheet-row">
                <div className="sheet-cell">??</div>
                <div className="sheet-cell">LNNP310524</div>
                <div className="sheet-cell">$7,321</div>
                <div className="sheet-cell" style={{ color: '#f59e0b' }}>see tab 3</div>
                <div className="sheet-cell red">*</div>
              </div>
              <div className="sheet-row">
                <div className="sheet-cell" style={{ color: '#94a3b8', fontStyle: 'italic' }}>check WA</div>
                <div className="sheet-cell">LNMT310124</div>
                <div className="sheet-cell">$5,000</div>
                <div className="sheet-cell">31 Jan 26</div>
                <div className="sheet-cell" style={{ color: '#94a3b8' }}>unclear</div>
              </div>
            </div>
            <div className="arrow-connector">&#8595; replace this with &#8595;</div>
            <div className="dashboard-mini">
              <div className="dash-mini-kpis">
                <div className="dash-mini-kpi">
                  <div className="dash-mini-label">Portfolio</div>
                  <div className="dash-mini-val">$160k</div>
                </div>
                <div className="dash-mini-kpi">
                  <div className="dash-mini-label">Repayment Pressure Index</div>
                  <div className="dash-mini-val" style={{ color: 'var(--lp-green)' }}>2.6x</div>
                </div>
              </div>
              <div className="dash-mini-bar" style={{ marginBottom: 8 }}>
                <div className="dash-mini-fill" style={{ width: '72%', background: 'var(--lp-green)', height: '100%' }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '7px 10px', background: 'color-mix(in oklch, var(--lp-inv-text) 4%, transparent)', borderRadius: 6, border: '1px solid var(--lp-inv-border-faint)' }}>
                  <span style={{ color: 'var(--lp-inv-text-muted)' }}>LNMH090224 · Doe J.</span>
                  <span style={{ color: 'var(--lp-green)', fontWeight: 600 }}>Matured &#10003;</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '7px 10px', background: 'color-mix(in oklch, var(--lp-inv-text) 4%, transparent)', borderRadius: 6, border: '1px solid var(--lp-inv-border-faint)' }}>
                  <span style={{ color: 'var(--lp-inv-text-muted)' }}>LNMV150424 · Tendai N.</span>
                  <span style={{ color: 'var(--secondary)', fontWeight: 600 }}>Due in 3 days</span>
                </div>
              </div>
            </div>
          </div>

          <div className="problem-content reveal reveal-delay-2">
            <ul className="problem-list">
              {[
                ['Loans tracked across multiple files', 'Different versions, different tabs, no single source of truth — and anyone can accidentally overwrite it.'],
                ['Missed payments destroy credit and investor relationships', 'A single late repayment can trigger penalty clauses, damage hard-won investor trust, and create a cascade of financial stress that takes months to unwind.'],
                ['No single view of your full borrowing exposure', "When obligations are spread across private investors, banks, and corporate facilities, there's no consolidated picture of what's due, when it's due, or what it's collectively costing you."],
                ['No structured staff workflow', "Chasing staff over WhatsApp to confirm payments isn't a process — it's chaos with extra steps."],
                ['Sensitive investor data too exposed', "Everyone with file access can see bank details, IDs, and personal information that most staff shouldn't."],
              ].map(([title, desc], i) => {
                const Icon = PROBLEM_ICONS[i]
                return (
                  <li key={i} className="problem-item">
                    <div className="problem-icon"><Icon className="h-5 w-5" /></div>
                    <div className="problem-text">
                      <h4>{title}</h4>
                      <p>{desc}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
