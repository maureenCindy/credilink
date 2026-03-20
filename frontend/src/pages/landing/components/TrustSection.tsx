import { Lock, ShieldCheck, ClipboardList } from 'lucide-react'

const TRUST_ITEMS = [
  { Icon: Lock, title: 'Encrypted in transit & at rest', desc: 'All data transmitted over TLS 1.3. Sensitive fields — bank accounts, national IDs — encrypted at rest with AES-256.' },
  { Icon: ShieldCheck, title: 'Tenant-isolated workspaces', desc: 'Your data is completely isolated from every other account on the platform. Cross-tenant access is architecturally impossible.' },
  { Icon: ClipboardList, title: 'Immutable audit trail', desc: 'Every action is permanently logged — who did it, when, from where. Audit logs cannot be altered by anyone.' },
]

export default function TrustSection() {
  return (
    <section id="trust">
      <div className="container">
        <div className="trust-header reveal">
          <div className="section-tag"><span className="tag tag-light">Trust &amp; Security</span></div>
          <h2 className="section-title">Your financial data is in safe hands</h2>
          <p className="section-sub">Built with financial-grade security from day one. Your data is never shared, never sold, never compromised.</p>
        </div>
        <div className="trust-grid">
          {TRUST_ITEMS.map(({ Icon, title, desc }, i) => (
            <div key={i} className={`trust-card reveal reveal-delay-${i + 1}`}>
              <div className="trust-icon"><Icon className="h-5 w-5" /></div>
              <h4>{title}</h4>
              <p>{desc}</p>
            </div>
          ))}
        </div>
        <div className="trust-testimonials">
          {[
            { text: '"We used to manage 6 investors across 3 spreadsheets. Now everything is in one place and my staff actually know what to do each week."', name: 'Tendai M.', role: 'Investment Club Manager, Zimbabwe', color: 'var(--primary)', initial: 'T' },
            { text: '"The agreement template feature alone saved me hours. I upload my template once, and RepayIntel handles the rest — merged, sent, tracked."', name: 'Blessing C.', role: 'Private Lender, South Africa', color: 'var(--lp-inv-bg-hover)', initial: 'B' },
            { text: '"The staff permissions are exceptional. My field officers process repayments without ever seeing sensitive investor data. That\'s exactly what I needed."', name: 'Rutendo K.', role: 'Fund Manager, United Kingdom', color: 'var(--lp-green)', initial: 'R' },
          ].map((t, i) => (
            <div key={i} className={`testimonial reveal reveal-delay-${i + 1}`}>
              <div className="testimonial-stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
              <p className="testimonial-text">{t.text}</p>
              <div className="testimonial-author">
                <div className="testimonial-avatar" style={{ background: t.color }}>{t.initial}</div>
                <div>
                  <div className="testimonial-name">{t.name}</div>
                  <div className="testimonial-role">{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
