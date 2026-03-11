import { useState } from 'react'

const SCREENSHOT_TABS = ['dashboard', 'loans', 'tasks'] as const
type ScreenshotTab = (typeof SCREENSHOT_TABS)[number]

export default function ScreenshotsSection() {
  const [activeTab, setActiveTab] = useState<ScreenshotTab>('dashboard')

  return (
    <section id="screenshots">
      <div className="hero-grid-bg" />
      <div className="container">
        <div className="screenshots-header reveal">
          <div className="section-tag"><span className="tag tag-dark">Product</span></div>
          <h2 className="section-title" style={{ color: 'var(--lp-inv-text)' }}>See the platform in action</h2>
          <p className="section-sub">A clean, focused interface built for daily operational use.</p>
        </div>
        <div className="screenshots-tabs reveal">
          {(['Dashboard', 'Loan Portfolio', 'Task Workflow'] as const).map((label, i) => (
            <button
              key={i}
              className={`ss-tab ${activeTab === SCREENSHOT_TABS[i] ? 'active' : ''}`}
              onClick={() => setActiveTab(SCREENSHOT_TABS[i])}
            >{label}</button>
          ))}
        </div>
        <div className="screenshots-display reveal reveal-delay-2">
          {/* Dashboard Tab */}
          <div className={`screenshot-panel ${activeTab === 'dashboard' ? 'active' : ''}`}>
            <div className="screen-mockup">
              <div className="screen-titlebar">
                <div className="titlebar-dot" style={{ background: '#ef4444' }} />
                <div className="titlebar-dot" style={{ background: '#f59e0b' }} />
                <div className="titlebar-dot" style={{ background: '#22c55e' }} />
                <span style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)', marginLeft: 8 }}>RepayIntel — Owner Dashboard</span>
              </div>
              <div className="screen-content">
                <div className="full-dash-grid">
                  {[
                    ['Total Investors', '8', '↑ 2 this month'],
                    ['Active Loans', '14', '↑ 3 this month'],
                    ['Portfolio Value', '$342k', '↑ 12.4%'],
                    ['RPI Score', '2.6x', 'Healthy'],
                  ].map(([label, val, change], i) => (
                    <div key={i} className="fdash-kpi">
                      <div className="fdash-kpi-label">{label}</div>
                      <div className="fdash-kpi-val" style={i === 3 ? { color: 'var(--lp-green)' } : undefined}>{val}</div>
                      <div className="fdash-kpi-change">{change}</div>
                    </div>
                  ))}
                </div>
                <div className="fdash-bottom">
                  <div className="fdash-chart-area">
                    <div className="fdash-chart-title">Monthly Repayments (USD)</div>
                    <div className="bar-chart">
                      {[40, 65, 55, 80, 45, 90].map((h, i) => (
                        <div key={i} className="bar" style={{ height: `${h}%`, background: i === 5 ? 'var(--primary)' : `color-mix(in oklch, var(--primary) ${20 + i * 5}%, transparent)` }} />
                      ))}
                    </div>
                  </div>
                  <div className="loan-list-area">
                    <div className="fdash-chart-title">Active Loans</div>
                    {[
                      ['LNMV150424 — Tendai N.', 'Active', 'status-active'],
                      ['LNMT310124 — Rutendo M.', 'Active', 'status-active'],
                      ['LNNP310524 — Blessing C.', 'Overdue', 'status-overdue'],
                      ['LNQQ200226 — Farai D.', 'Awaiting Sig.', 'status-pending'],
                    ].map(([name, status, cls], i) => (
                      <div key={i} className="loan-row">
                        <span className="loan-name">{name}</span>
                        <span className={`loan-status ${cls}`}>{status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Loans Tab */}
          <div className={`screenshot-panel ${activeTab === 'loans' ? 'active' : ''}`}>
            <div className="screen-mockup">
              <div className="screen-titlebar">
                <div className="titlebar-dot" style={{ background: '#ef4444' }} />
                <div className="titlebar-dot" style={{ background: '#f59e0b' }} />
                <div className="titlebar-dot" style={{ background: '#22c55e' }} />
                <span style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)', marginLeft: 8 }}>RepayIntel — Loan Portfolio</span>
              </div>
              <div className="screen-content">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--lp-inv-text)' }}>All Loans <span style={{ color: 'var(--lp-inv-text-faint)', fontWeight: 400, fontSize: 12 }}>14 total</span></span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <div style={{ height: 32, padding: '0 12px', background: 'color-mix(in oklch, var(--lp-inv-text) 6%, transparent)', border: '1px solid var(--lp-inv-border)', borderRadius: 8, display: 'flex', alignItems: 'center', fontSize: 11.5, color: 'var(--lp-inv-text-faint)' }}>Filter by status &#9662;</div>
                    <div style={{ height: 32, padding: '0 12px', background: 'var(--primary)', borderRadius: 8, display: 'flex', alignItems: 'center', fontSize: 11.5, color: 'var(--lp-inv-text)', fontWeight: 600 }}>+ New Loan</div>
                  </div>
                </div>
                <div style={{ background: 'color-mix(in oklch, var(--lp-inv-text) 3%, transparent)', border: '1px solid var(--lp-inv-border-faint)', borderRadius: 10, overflow: 'hidden' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 1fr 0.8fr', padding: '10px 16px', borderBottom: '1px solid var(--lp-inv-border-faint)' }}>
                    {['Loan Code', 'Investor', 'Principal', 'Maturity', 'Outstanding', 'Status'].map((h) => (
                      <span key={h} style={{ fontSize: 10, color: 'var(--lp-inv-text-faint)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</span>
                    ))}
                  </div>
                  {[
                    ['LNMV150424', 'Tendai Ncube', '$45,000', '03 Jul 2025', '$42,200', 'Active'],
                    ['LNMT310124', 'Rutendo Moyo', '$5,000', '31 Jan 2026', '$4,800', 'Active'],
                    ['LNNP310524', 'Blessing Choto', '$7,321', '28 Feb 2025', '$7,321', 'Overdue'],
                    ['LNQQ200226', 'Farai Dube', '$30,000', '20 Feb 2027', '$30,000', 'Awaiting Sig.'],
                  ].map(([code, inv, prin, mat, out, status], i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 1fr 0.8fr', padding: '12px 16px', borderBottom: '1px solid var(--lp-inv-border-faint)', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: 'var(--ring)', fontWeight: 600 }}>{code}</span>
                      <span style={{ fontSize: 12, color: 'var(--lp-inv-text-muted)' }}>{inv}</span>
                      <span style={{ fontSize: 12, color: 'color-mix(in oklch, var(--lp-inv-text) 80%, transparent)', fontWeight: 500 }}>{prin}</span>
                      <span style={{ fontSize: 12, color: 'var(--lp-inv-text-faint)' }}>{mat}</span>
                      <span style={{ fontSize: 12, color: 'color-mix(in oklch, var(--lp-inv-text) 80%, transparent)' }}>{out}</span>
                      <span style={{
                        fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 99,
                        ...(status === 'Active' ? { background: 'color-mix(in oklch, var(--lp-green) 15%, transparent)', color: 'var(--lp-green)' } :
                          status === 'Overdue' ? { background: 'color-mix(in oklch, var(--lp-red) 15%, transparent)', color: 'var(--lp-red)' } :
                          { background: 'color-mix(in oklch, var(--secondary) 15%, transparent)', color: 'var(--secondary)' })
                      }}>{status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Tasks Tab */}
          <div className={`screenshot-panel ${activeTab === 'tasks' ? 'active' : ''}`}>
            <div className="screen-mockup">
              <div className="screen-titlebar">
                <div className="titlebar-dot" style={{ background: '#ef4444' }} />
                <div className="titlebar-dot" style={{ background: '#f59e0b' }} />
                <div className="titlebar-dot" style={{ background: '#22c55e' }} />
                <span style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)', marginLeft: 8 }}>RepayIntel — Task Workflow</span>
              </div>
              <div className="screen-content">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  {[
                    { col: 'Available', tasks: [
                      { type: 'Repayment', ref: 'LNMV150424', due: 'Due in 3 days', amt: '$10,051' },
                      { type: 'Signature', ref: 'LNQQ200226', due: 'Awaiting since 5 Mar', amt: '$30,000' },
                    ]},
                    { col: 'In Progress', tasks: [
                      { type: 'Repayment', ref: 'LNMT310124', due: 'Proof uploaded', amt: '$441' },
                    ]},
                    { col: 'Completed', tasks: [
                      { type: 'Repayment', ref: 'LNMH090224', due: 'Verified 8 Mar', amt: '$5,615' },
                      { type: 'Repayment', ref: 'LNMA310524', due: 'Verified 7 Mar', amt: '$3,408' },
                    ]},
                  ].map((col, ci) => (
                    <div key={ci}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--lp-inv-text-faint)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{col.col}</span>
                        <span style={{ fontSize: 10, background: 'color-mix(in oklch, var(--lp-inv-text) 6%, transparent)', color: 'var(--lp-inv-text-faint)', padding: '2px 8px', borderRadius: 99 }}>{col.tasks.length}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {col.tasks.map((t, ti) => (
                          <div key={ti} style={{ background: 'color-mix(in oklch, var(--lp-inv-text) 4%, transparent)', border: '1px solid var(--lp-inv-border)', borderRadius: 10, padding: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                              <span style={{ fontSize: 10, background: 'color-mix(in oklch, var(--primary) 20%, transparent)', color: 'var(--ring)', padding: '2px 7px', borderRadius: 99, fontWeight: 600 }}>{t.type}</span>
                              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--lp-inv-text)' }}>{t.amt}</span>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'color-mix(in oklch, var(--lp-inv-text) 75%, transparent)', marginBottom: 3 }}>{t.ref}</div>
                            <div style={{ fontSize: 11, color: 'var(--lp-inv-text-faint)' }}>{t.due}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
