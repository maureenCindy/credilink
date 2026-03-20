import { ArrowRight } from './Icons'

interface HeroSectionProps {
  scrollTo: (id: string) => void
}

export default function HeroSection({ scrollTo }: HeroSectionProps) {

  return (
    <section id="hero">
      <div className="hero-grid-bg" />
      <div className="hero-glow" />
      <div className="hero-glow-2" />
      <div className="hero-inner">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <span className="tag tag-light">
              <svg width="6" height="6" viewBox="0 0 6 6" fill="currentColor"><circle cx="3" cy="3" r="3"/></svg>
              Intelligent Repayment Management
            </span>
          </div>
          <h1 className="hero-title">Never miss a payment.<br/>Never pay more than<br/><em>you have to.</em></h1>
          <p className="hero-sub">RepayIntel gives individuals and businesses a single intelligent hub to track every loan obligation, schedule repayments automatically, and surface the insights that help you reduce borrowing costs — before they compound.</p>
          <div className="hero-actions">
            <a href="#auth-section" className="btn-hero-primary" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>
              Get Started for free <ArrowRight />
            </a>
            <a href="#how-it-works" className="btn-hero-ghost" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2"/><path d="M6.5 5.5l4 2.5-4 2.5V5.5z" fill="currentColor"/></svg>
              See How it Works
            </a>
          </div>
          <div className="hero-trust">
            <div className="hero-trust-item">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1L2 3.5V7C2 10 4.5 12.8 7 13.5C9.5 12.8 12 10 12 7V3.5L7 1Z" stroke="currentColor" strokeWidth="1.2"/><path d="M5 7l1.5 1.5L9 5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
              Encrypted &amp; secure
            </div>
            <div className="hero-trust-item">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.2"/><path d="M7 4v3.5l2 1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
              No card required
            </div>
            <div className="hero-trust-item">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1.5C5 1.5 2.5 3 2.5 6.5C2.5 9.5 5 12 7 12.5C9 12 11.5 9.5 11.5 6.5C11.5 3 9 1.5 7 1.5Z" stroke="currentColor" strokeWidth="1.2"/></svg>
              Used worldwide
            </div>
          </div>
        </div>

        {/* Layered Dashboard + Calendar Mockup */}
        <div className="hero-visual">
          {/* Back layer: Dashboard metrics */}
          <div className="dashboard-mockup">
            <div className="mockup-float">● Live</div>
            <div className="mockup-topbar">
              <span className="mockup-title">Portfolio Analytics</span>
              <span className="mockup-date">March 2026</span>
            </div>

            {/* Repayments due this month — hero metric */}
            <div className="mockup-hero-metric">
              <div className="mockup-hero-metric-left">
                <div className="mockup-kpi-label">Repayments Due This Month</div>
                <div className="mockup-hero-metric-value">$28,400</div>
                <div className="mockup-hero-metric-breakdown">
                  <span className="mhm-pill mhm-collected">$18.2k collected</span>
                  <span className="mhm-pill mhm-pending">$10.2k pending</span>
                </div>
              </div>
              <div className="mockup-hero-metric-ring">
                <svg viewBox="0 0 48 48" width="56" height="56">
                  <circle cx="24" cy="24" r="19" fill="none" stroke="oklch(0.92 0.01 195)" strokeWidth="5"/>
                  <circle cx="24" cy="24" r="19" fill="none" stroke="var(--primary)" strokeWidth="5"
                    strokeDasharray="119.38" strokeDashoffset="45.36" strokeLinecap="round"
                    transform="rotate(-90 24 24)" className="ring-progress"/>
                </svg>
                <span className="ring-pct">64%</span>
              </div>
            </div>

            {/* Two-column: Diversification + Effective Rate */}
            <div className="mockup-kpis mockup-kpis-2col">
              <div className="mockup-kpi mockup-kpi-diversification">
                <div className="mockup-kpi-label">Exposure by Investor</div>
                <div className="diversification-bars">
                  <div className="div-bar-row">
                    <span className="div-bar-label">J. Moyo</span>
                    <div className="div-bar-track"><div className="div-bar-fill div-fill-1" style={{ width: '38%' }} /></div>
                    <span className="div-bar-amt">$130k</span>
                    <span className="div-bar-pct div-risk-high">38%</span>
                  </div>
                  <div className="div-bar-row">
                    <span className="div-bar-label">T. Ndlovu</span>
                    <div className="div-bar-track"><div className="div-bar-fill div-fill-2" style={{ width: '26%' }} /></div>
                    <span className="div-bar-amt">$89k</span>
                    <span className="div-bar-pct div-risk-med">26%</span>
                  </div>
                  <div className="div-bar-row">
                    <span className="div-bar-label">R. Cheng</span>
                    <div className="div-bar-track"><div className="div-bar-fill div-fill-3" style={{ width: '21%' }} /></div>
                    <span className="div-bar-amt">$72k</span>
                    <span className="div-bar-pct div-risk-low">21%</span>
                  </div>
                  <div className="div-bar-row">
                    <span className="div-bar-label">5 others</span>
                    <div className="div-bar-track"><div className="div-bar-fill div-fill-4" style={{ width: '15%' }} /></div>
                    <span className="div-bar-amt">$51k</span>
                    <span className="div-bar-pct div-risk-low">15%</span>
                  </div>
                </div>
              </div>
              <div className="mockup-kpi mockup-kpi-rate">
                <div className="mockup-kpi-label">Effective Interest Rate</div>
                <div className="rate-display">
                  <span className="rate-value">14.2%</span>
                  <span className="rate-unit">p.a.</span>
                </div>
                <div className="rate-compare">
                  <div className="rate-row">
                    <span className="rate-dot rate-dot-you" />
                    <span className="rate-row-label">Your portfolio</span>
                    <span className="rate-row-val">14.2%</span>
                  </div>
                  <div className="rate-row">
                    <span className="rate-dot rate-dot-market" />
                    <span className="rate-row-label">Market avg</span>
                    <span className="rate-row-val">18.6%</span>
                  </div>
                </div>
                <div className="mockup-kpi-sub">&#8595; 4.4% below market</div>
              </div>
            </div>
          </div>

          {/* Front layer: Calendar card */}
          <div className="calendar-mockup">
            <div className="cal-header">
              <span className="cal-title">This Week</span>
              <span className="cal-nav">
                <span className="cal-nav-btn">&#8249;</span>
                <span className="cal-nav-label">17 – 23 Mar</span>
                <span className="cal-nav-btn">&#8250;</span>
              </span>
            </div>
            <div className="cal-days">
              <div className="cal-day">
                <div className="cal-day-label">Mon 17</div>
                <div className="cal-event cal-ev-repayment">
                  <span className="cal-ev-icon">&#9679;</span>
                  <div className="cal-ev-body">
                    <span className="cal-ev-title">LNMV15 Repayment</span>
                    <span className="cal-ev-meta">$10,051</span>
                  </div>
                </div>
              </div>
              <div className="cal-day">
                <div className="cal-day-label">Tue 18</div>
                <div className="cal-event cal-ev-task">
                  <span className="cal-ev-icon">&#9679;</span>
                  <div className="cal-ev-body">
                    <span className="cal-ev-title">Review agreement</span>
                    <span className="cal-ev-meta">LNQQ07</span>
                  </div>
                </div>
              </div>
              <div className="cal-day cal-day-today">
                <div className="cal-day-label">Thu 20 <span className="cal-today-badge">Today</span></div>
                <div className="cal-event cal-ev-overdue">
                  <span className="cal-ev-icon">&#9650;</span>
                  <div className="cal-ev-body">
                    <span className="cal-ev-title">Overdue 5 days</span>
                    <span className="cal-ev-meta">LNRK02 — $3,200</span>
                  </div>
                </div>
                <div className="cal-event cal-ev-maturity">
                  <span className="cal-ev-icon">&#9679;</span>
                  <div className="cal-ev-body">
                    <span className="cal-ev-title">Loan matures</span>
                    <span className="cal-ev-meta">LNMT31</span>
                  </div>
                </div>
              </div>
              <div className="cal-day">
                <div className="cal-day-label">Fri 21</div>
                <div className="cal-event cal-ev-repayment">
                  <span className="cal-ev-icon">&#9679;</span>
                  <div className="cal-ev-body">
                    <span className="cal-ev-title">LNAB09 Repayment</span>
                    <span className="cal-ev-meta">$5,600</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
