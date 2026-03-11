import { useEffect, useRef } from 'react'
import { ArrowRight } from './Icons'

interface HeroSectionProps {
  scrollTo: (id: string) => void
}

export default function HeroSection({ scrollTo }: HeroSectionProps) {
  const rpiFillRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      rpiFillRef.current?.classList.add('animate')
    }, 800)
    return () => clearTimeout(timer)
  }, [])

  return (
    <section id="hero">
      <div className="hero-grid-bg" />
      <div className="hero-glow" />
      <div className="hero-glow-2" />
      <div className="hero-inner">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <span className="tag tag-dark">
              <svg width="6" height="6" viewBox="0 0 6 6" fill="currentColor"><circle cx="3" cy="3" r="3"/></svg>
              Loan Management Platform
            </span>
          </div>
          <h1 className="hero-title">Manage investor loans<br/><em>without spreadsheets</em></h1>
          <p className="hero-sub">Track investors, automate repayment schedules, assign tasks to your team, and manage your entire loan portfolio from one secure platform.</p>
          <div className="hero-actions">
            <a href="#auth-section" className="btn-hero-primary" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>
              Start Free <ArrowRight />
            </a>
            <a href="#how-it-works" className="btn-hero-ghost" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2"/><path d="M6.5 5.5l4 2.5-4 2.5V5.5z" fill="currentColor"/></svg>
              See How it Works
            </a>
          </div>
          <div className="hero-trust">
            <div className="hero-trust-item">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1L2 3.5V7C2 10 4.5 12.8 7 13.5C9.5 12.8 12 10 12 7V3.5L7 1Z" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"/><path d="M5 7l1.5 1.5L9 5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" strokeLinecap="round"/></svg>
              Encrypted &amp; secure
            </div>
            <div className="hero-trust-item">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"/><path d="M7 4v3.5l2 1.5" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" strokeLinecap="round"/></svg>
              No card required
            </div>
            <div className="hero-trust-item">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1.5C5 1.5 2.5 3 2.5 6.5C2.5 9.5 5 12 7 12.5C9 12 11.5 9.5 11.5 6.5C11.5 3 9 1.5 7 1.5Z" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"/></svg>
              Used by lenders worldwide
            </div>
          </div>
        </div>

        {/* Dashboard Mockup */}
        <div className="hero-visual">
          <div className="dashboard-mockup">
            <div className="mockup-float">● Live</div>
            <div className="mockup-topbar">
              <span className="mockup-title">Portfolio Overview</span>
              <span className="mockup-date">10 Mar 2026</span>
            </div>
            <div className="mockup-kpis">
              <div className="mockup-kpi">
                <div className="mockup-kpi-label">Total Investors</div>
                <div className="mockup-kpi-value">8</div>
                <div className="mockup-kpi-sub">&#8593; 2 this month</div>
              </div>
              <div className="mockup-kpi">
                <div className="mockup-kpi-label">Active Loans</div>
                <div className="mockup-kpi-value">14</div>
                <div className="mockup-kpi-sub">&#8593; 3 this month</div>
              </div>
              <div className="mockup-kpi">
                <div className="mockup-kpi-label">Portfolio Value</div>
                <div className="mockup-kpi-value">$342k</div>
                <div className="mockup-kpi-sub">&#8593; 12.4% vs last mo</div>
              </div>
              <div className="mockup-kpi">
                <div className="mockup-kpi-label">Due This Month</div>
                <div className="mockup-kpi-value">$28k</div>
                <div className="mockup-kpi-sub" style={{ color: 'var(--secondary)' }}>3 repayments</div>
              </div>
            </div>
            <div className="mockup-rpi">
              <div className="mockup-rpi-top">
                <span className="mockup-rpi-label">Repayment Pressure Index</span>
                <span className="mockup-rpi-score">Healthy — 2.6x</span>
              </div>
              <div className="rpi-track"><div className="rpi-fill" ref={rpiFillRef} /></div>
            </div>
            <div className="mockup-tasks">
              <div className="mockup-task">
                <div className="task-dot pending" />
                <span className="task-text">LNMV150424 — Repayment due in 3 days</span>
                <span className="task-amt">$10,051</span>
              </div>
              <div className="mockup-task">
                <div className="task-dot due" />
                <span className="task-text">LNQQ070824 — Signature pending</span>
                <span className="task-amt">$60,000</span>
              </div>
              <div className="mockup-task">
                <div className="task-dot ok" />
                <span className="task-text">LNMT310124 — Payment verified &#10003;</span>
                <span className="task-amt">$5,300</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
