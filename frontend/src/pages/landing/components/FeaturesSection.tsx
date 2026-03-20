import { FileText, BarChart3, UsersRound, CheckCircle2, Upload, Wand2, Send, Landmark, CalendarClock, ScrollText, Camera, FileBarChart } from 'lucide-react'

export default function FeaturesSection() {
  return (
    <section id="features">
      <div className="container">
        <div className="features-header reveal">
          <div className="section-tag"><span className="tag tag-light">Features</span></div>
          <h2 className="section-title">Everything you need to stay ahead of <em>every obligation</em></h2>
          <p className="section-sub">RepayIntel combines intelligent scheduling, real-time alerts, and cost analysis tools in one clean platform.</p>
        </div>
        {/* Portfolio Analytics — expanded feature card */}
        <div className="feature-access-card feature-analytics-card reveal">
          <div className="feature-access-content">
            <div className="feature-card-icon icon-primary"><BarChart3 className="h-5 w-5" /></div>
            <div className="feature-access-label">Portfolio Analytics &amp; Cost Intelligence</div>
            <h3 className="feature-access-title">See what every loan is truly costing you — and where you can save.</h3>
            <p className="feature-access-desc">
              RepayIntel turns raw loan data into actionable intelligence. Track collection performance, monitor
              investor exposure, benchmark interest rates, and surface cost reduction opportunities — all from
              one unified dashboard.
            </p>
          </div>
          <div className="feature-access-visual">
            <div className="analytics-metrics-grid">
              <div className="analytics-tile">
                <span className="analytics-tile-label">Repayment Due</span>
                <span className="analytics-tile-value">$3k</span>
                <span className="analytics-tile-change analytics-up">&#8593; 12.4%</span>
              </div>
              <div className="analytics-tile">
                <span className="analytics-tile-label">Average Effective Interest Rate</span>
                <span className="analytics-tile-value">14.2%</span>
                <span className="analytics-tile-change analytics-down">&#8595; 4.4% vs market</span>
              </div>
              <div className="analytics-tile">
                <span className="analytics-tile-label">Days to Maturity</span>
                <span className="analytics-tile-value">90</span>
                <span className="analytics-tile-change analytics-down">&#8595;</span>
              </div>
              <div className="analytics-tile">
                <span className="analytics-tile-label">Repayment Pressure Index</span>
                <span className="analytics-tile-value analytics-tile-healthy">Healthy</span>
                <div className="analytics-bar-track"><div className="analytics-bar-fill analytics-bar-green" style={{ width: '72%' }} /></div>
              </div>
            </div>
            <div className="analytics-exposure">
              <span className="analytics-exposure-label">Investor Exposure</span>
              <div className="analytics-exposure-bar">
                <div className="analytics-exp-seg analytics-exp-1" style={{ width: '38%' }} title="J. Moyo 38%"/>
                <div className="analytics-exp-seg analytics-exp-2" style={{ width: '26%' }} title="T. Ndlovu 26%"/>
                <div className="analytics-exp-seg analytics-exp-3" style={{ width: '21%' }} title="R. Cheng 21%"/>
                <div className="analytics-exp-seg analytics-exp-4" style={{ width: '15%' }} title="5 others 15%"/>
              </div>
              <div className="analytics-exposure-legend">
                <span><span className="analytics-exp-dot analytics-exp-1"/>J. Moyo 38%</span>
                <span><span className="analytics-exp-dot analytics-exp-2"/>T. Ndlovu 26%</span>
                <span><span className="analytics-exp-dot analytics-exp-3"/>R. Cheng 21%</span>
                <span><span className="analytics-exp-dot analytics-exp-4"/>Others 15%</span>
              </div>
            </div>
            <ul className="access-checks">
              <li><CheckCircle2 className="h-4 w-4" /> Overpayment timing and early settlement savings surfaced automatically</li>
              <li><CheckCircle2 className="h-4 w-4" /> Rate comparison benchmarks across your entire portfolio</li>
              <li><CheckCircle2 className="h-4 w-4" /> Exportable reports for investor updates and board meetings</li>
            </ul>
          </div>
        </div>

        {/* Smart Repayment Scheduling — expanded feature card */}
        <div className="feature-access-card reveal">
          <div className="feature-access-content">
            <div className="feature-card-icon icon-green"><CalendarClock className="h-5 w-5" /></div>
            <div className="feature-access-label">Smart Repayment Scheduling</div>
            <h3 className="feature-access-title">Auto-generate schedules. Sync with your calendar. Never miss a date.</h3>
            <p className="feature-access-desc">
              Tell RepayIntel the loan type — compounded, simple interest, bullet, or custom — and it builds
              the full repayment schedule instantly. Every due date lands on your calendar with colour-coded alerts.
            </p>
          </div>
          <div className="feature-access-visual">
            <div className="sched-calendar">
              <div className="sched-cal-header">
                <span className="sched-cal-month">March 2026</span>
                <div className="sched-cal-legend">
                  <span className="sched-legend-item"><span className="sched-legend-dot sched-dot-due" />Due</span>
                  <span className="sched-legend-item"><span className="sched-legend-dot sched-dot-paid" />Paid</span>
                  <span className="sched-legend-item"><span className="sched-legend-dot sched-dot-overdue" />Overdue</span>
                </div>
              </div>
              <div className="sched-cal-weekdays">
                {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <span key={d}>{d}</span>)}
              </div>
              <div className="sched-cal-grid">
                {/* Row 1: starts on Saturday */}
                {[null,null,null,null,null,null,1].map((d,i) => <span key={i} className="sched-cal-day">{d}</span>)}
                {/* Row 2 */}
                {[2,3,4,5,6,7,8].map(d => <span key={d} className={`sched-cal-day${d===5 ? ' sched-day-paid' : ''}`}>{d}</span>)}
                {/* Row 3 */}
                {[9,10,11,12,13,14,15].map(d => <span key={d} className={`sched-cal-day${d===12 ? ' sched-day-overdue' : d===15 ? ' sched-day-paid' : ''}`}>{d}</span>)}
                {/* Row 4 */}
                {[16,17,18,19,20,21,22].map(d => <span key={d} className={`sched-cal-day${d===20 ? ' sched-day-today' : d===19 ? ' sched-day-due' : ''}`}>{d}</span>)}
                {/* Row 5 */}
                {[23,24,25,26,27,28,29].map(d => <span key={d} className={`sched-cal-day${d===25 ? ' sched-day-due' : d===28 ? ' sched-day-due' : ''}`}>{d}</span>)}
                {/* Row 6 */}
                {[30,31,null,null,null,null,null].map((d,i) => <span key={`6-${i}`} className="sched-cal-day">{d}</span>)}
              </div>
              <div className="sched-cal-upcoming">
                <div className="sched-upcoming-row">
                  <span className="sched-legend-dot sched-dot-due" />
                  <span className="sched-upcoming-label">LNMV15 — $10,051</span>
                  <span className="sched-upcoming-date">25 Mar</span>
                </div>
                <div className="sched-upcoming-row">
                  <span className="sched-legend-dot sched-dot-due" />
                  <span className="sched-upcoming-label">LNAB09 — $5,600</span>
                  <span className="sched-upcoming-date">28 Mar</span>
                </div>
              </div>
            </div>
            <ul className="access-checks">
              <li><CheckCircle2 className="h-4 w-4" /> Supports compounded, simple interest, bullet, and custom schedules</li>
              <li><CheckCircle2 className="h-4 w-4" /> Colour-coded calendar shows paid, due, and overdue at a glance</li>
              <li><CheckCircle2 className="h-4 w-4" /> Automatic reminders sent before each due date</li>
            </ul>
          </div>
        </div>

        {/* Team Access Control — expanded feature card */}
        <div className="feature-access-card reveal">
          <div className="feature-access-content">
            <div className="feature-card-icon icon-teal"><UsersRound className="h-5 w-5" /></div>
            <div className="feature-access-label">Team Access Control</div>
            <h3 className="feature-access-title">Your team sees exactly what they need — nothing more.</h3>
            <p className="feature-access-desc">
              Create named permission groups, assign staff to them, and define precisely which fields each group
              can read. Sensitive investor data stays protected without slowing anyone down.
            </p>
          </div>
          <div className="feature-access-visual">
            <div className="access-table">
              <div className="access-table-header">
                <span>Group</span>
                <span>Field Access</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#1A4FBB' }} />Finance</span>
                <span className="access-badge access-full">Full</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#D97706' }} />Loan Officers</span>
                <span className="access-badge access-partial">Partial</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#64748b' }} />Support</span>
                <span className="access-badge access-ref">Reference only</span>
              </div>
            </div>
            <ul className="access-checks">
              <li><CheckCircle2 className="h-4 w-4" /> Invite unlimited team members at no extra cost</li>
              <li><CheckCircle2 className="h-4 w-4" /> Bank account numbers, tax IDs, and national IDs stay hidden from unauthorised roles</li>
              <li><CheckCircle2 className="h-4 w-4" /> Every access change is logged in the immutable audit trail</li>
            </ul>
          </div>
        </div>
        {/* Investor Onboarding — expanded feature card */}
        <div className="feature-access-card reveal">
          <div className="feature-access-content">
            <div className="feature-card-icon icon-teal"><Landmark className="h-5 w-5" /></div>
            <div className="feature-access-label">Investor Onboarding</div>
            <h3 className="feature-access-title">Build investor trust from day one — with a profile that proves you're organised.</h3>
            <p className="feature-access-desc">
              Every investor you borrow from gets a complete, verified profile: identity documents, next-of-kin,
              bank details, preferred currency, and how they want to be contacted. Everything in one place, ready when it matters.
            </p>
          </div>
          <div className="feature-access-visual">
            <div className="access-table">
              <div className="access-table-header">
                <span>Profile Field</span>
                <span>Status</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#0F7A52' }} />Identity Documents</span>
                <span className="access-badge access-full">Verified</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#0F7A52' }} />Bank Details (USD)</span>
                <span className="access-badge access-full">Verified</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#D97706' }} />Next-of-Kin</span>
                <span className="access-badge access-partial">Pending</span>
              </div>
              <div className="access-table-row">
                <span className="access-group"><span className="access-dot" style={{ background: '#0F7A52' }} />Communication Pref</span>
                <span className="access-badge access-ref">Email</span>
              </div>
            </div>
            <ul className="access-checks">
              <li><CheckCircle2 className="h-4 w-4" /> Onboard diaspora investors in any currency — USD, ZAR, GBP, EUR and more</li>
              <li><CheckCircle2 className="h-4 w-4" /> Sensitive fields like bank accounts and national IDs are encrypted at rest</li>
              <li><CheckCircle2 className="h-4 w-4" /> Investors can update their own profile and next-of-kin via the self-service portal</li>
            </ul>
          </div>
        </div>

        {/* Document Automation — expanded feature card */}
        <div className="feature-access-card reveal">
          <div className="feature-access-content">
            <div className="feature-card-icon icon-teal"><FileText className="h-5 w-5" /></div>
            <div className="feature-access-label">Document Automation</div>
            <h3 className="feature-access-title">From loan details to signed agreement — in under a minute.</h3>
            <p className="feature-access-desc">
              Bring your own DOCX or PDF template. RepayIntel fills every field automatically and dispatches it
              for signature. No copy-pasting. No version mix-ups. No chasing.
            </p>
          </div>
          <div className="feature-access-visual">
            <div className="doc-auto-steps">
              <div className="doc-auto-step">
                <div className="doc-auto-step-icon"><Upload className="h-4 w-4" /></div>
                <div className="doc-auto-step-body">
                  <span className="doc-auto-step-title">Upload template</span>
                  <span className="doc-auto-step-desc">DOCX or PDF with merge fields</span>
                </div>
              </div>
              <div className="doc-auto-arrow">&#8594;</div>
              <div className="doc-auto-step">
                <div className="doc-auto-step-icon doc-auto-icon-active"><Wand2 className="h-4 w-4" /></div>
                <div className="doc-auto-step-body">
                  <span className="doc-auto-step-title">Auto-fill fields</span>
                  <span className="doc-auto-step-desc">Investor, loan terms, dates, amounts</span>
                </div>
              </div>
              <div className="doc-auto-arrow">&#8594;</div>
              <div className="doc-auto-step">
                <div className="doc-auto-step-icon"><Send className="h-4 w-4" /></div>
                <div className="doc-auto-step-body">
                  <span className="doc-auto-step-title">Send for signature</span>
                  <span className="doc-auto-step-desc">Dispatched instantly via email</span>
                </div>
              </div>
            </div>
            <ul className="access-checks">
              <li><CheckCircle2 className="h-4 w-4" /> Supports custom clause injection per loan type</li>
              <li><CheckCircle2 className="h-4 w-4" /> Every generated document stored and versioned automatically</li>
              <li><CheckCircle2 className="h-4 w-4" /> Works with your existing agreement templates — no reformatting</li>
            </ul>
          </div>
        </div>

        {/* Audit, Reporting & Payment Capture — expanded feature card */}
        <div className="feature-access-card reveal">
          <div className="feature-access-content">
            <div className="feature-card-icon icon-slate"><ScrollText className="h-5 w-5" /></div>
            <div className="feature-access-label">Audit, Reporting &amp; Payment Capture</div>
            <h3 className="feature-access-title">Every action recorded. Every payment verified. Every report ready.</h3>
            <p className="feature-access-desc">
              RepayIntel gives you a tamper-proof record of everything that happens across your portfolio.
              Staff upload proof of payment, you verify before anything is marked paid, and the system
              logs every action — who, what, when, and from where.
            </p>
          </div>
          <div className="feature-access-visual">
            <div className="audit-timeline">
              <div className="audit-entry">
                <div className="audit-entry-icon audit-icon-payment"><Camera className="h-3.5 w-3.5" /></div>
                <div className="audit-entry-body">
                  <span className="audit-entry-title">Payment proof uploaded</span>
                  <span className="audit-entry-meta">LNMV15 · $10,051 · by T. Moyo</span>
                </div>
                <span className="audit-entry-time">2 min ago</span>
              </div>
              <div className="audit-entry">
                <div className="audit-entry-icon audit-icon-verify"><CheckCircle2 className="h-3.5 w-3.5" /></div>
                <div className="audit-entry-body">
                  <span className="audit-entry-title">Payment verified &amp; confirmed</span>
                  <span className="audit-entry-meta">LNAB09 · $5,600 · by Owner</span>
                </div>
                <span className="audit-entry-time">1 hr ago</span>
              </div>
              <div className="audit-entry">
                <div className="audit-entry-icon audit-icon-report"><FileBarChart className="h-3.5 w-3.5" /></div>
                <div className="audit-entry-body">
                  <span className="audit-entry-title">Monthly statement generated</span>
                  <span className="audit-entry-meta">J. Moyo · March 2026 · PDF</span>
                </div>
                <span className="audit-entry-time">3 hrs ago</span>
              </div>
              <div className="audit-entry">
                <div className="audit-entry-icon audit-icon-change"><ScrollText className="h-3.5 w-3.5" /></div>
                <div className="audit-entry-body">
                  <span className="audit-entry-title">Loan terms updated</span>
                  <span className="audit-entry-meta">LNRK02 · Rate 12% → 11.5% · by Owner</span>
                </div>
                <span className="audit-entry-time">Yesterday</span>
              </div>
            </div>
            <div className="audit-reports-row">
              <div className="audit-report-chip"><FileBarChart className="h-3.5 w-3.5" /> Investor Statements</div>
              <div className="audit-report-chip"><FileBarChart className="h-3.5 w-3.5" /> Repayment Summary</div>
              <div className="audit-report-chip"><FileBarChart className="h-3.5 w-3.5" /> Portfolio Overview</div>
              <div className="audit-report-chip"><FileBarChart className="h-3.5 w-3.5" /> Ageing Report</div>
            </div>
            <ul className="access-checks">
              <li><CheckCircle2 className="h-4 w-4" /> Staff upload proof of payment — you verify before records update</li>
              <li><CheckCircle2 className="h-4 w-4" /> Immutable audit trail protects you in disputes and compliance reviews</li>
              <li><CheckCircle2 className="h-4 w-4" /> Generate and export 10+ report types in PDF or CSV on demand</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
