export default function FeaturesSection() {
  return (
    <section id="features">
      <div className="container">
        <div className="features-header reveal">
          <div className="section-tag"><span className="tag tag-light">Features</span></div>
          <h2 className="section-title">Everything you need to manage private investor loans</h2>
        </div>
        <div className="features-grid">
          {[
            ['🏦', 'icon-teal', 'Investor Profiles', 'KYC documents, next-of-kin, bank details, preferred currency and communication channel — all in one place.'],
            ['📄', 'icon-teal', 'Loan Agreement Generator', 'Upload your own DOCX or PDF template. RepayIntel merges loan data automatically and sends it for signature.'],
            ['⚡', 'icon-green', 'Repayment Task Automation', 'Every scheduled repayment generates a task for your team automatically — no manual scheduling needed.'],
            ['📸', 'icon-amber', 'Proof of Payment Capture', 'Staff upload payment evidence against every task. You verify before any record is marked paid.'],
            ['📊', 'icon-purple', 'Repayment Pressure Index', 'Real-time gauge of your liquidity vs upcoming obligations. Know your safe borrow capacity at a glance.'],
            ['👥', 'icon-teal', 'Staff Permission Groups', 'Invite team members, create permission groups, and control exactly which fields each group can see.'],
            ['🌍', 'icon-green', 'Multi-Currency', 'USD, ZAR, GBP, EUR, ZWG and more. Exchange rates captured at each transaction point for accurate reporting.'],
            ['📋', 'icon-slate', 'Immutable Audit Trail', 'Every action logged — who did what, when, and from where. Nothing gets disputed without a record.'],
          ].map(([icon, iconClass, title, desc], i) => (
            <div key={i} className={`feature-card reveal reveal-delay-${(i % 4) + 1}`}>
              <div className={`feature-card-icon ${iconClass}`}>{icon}</div>
              <h4>{title}</h4>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
