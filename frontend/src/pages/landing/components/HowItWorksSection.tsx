export default function HowItWorksSection() {
  return (
    <section id="how-it-works">
      <div className="hero-grid-bg" />
      <div className="container hiw-inner">
        <div className="hiw-header reveal">
          <div className="section-tag"><span className="tag tag-dark">How it Works</span></div>
          <h2 className="section-title" style={{ color: 'var(--lp-inv-text)' }}>Up and running in three steps</h2>
          <p className="section-sub" style={{ color: 'var(--lp-inv-text-faint)' }}>No training required. No accountant needed. If you can manage a spreadsheet, you can manage RepayIntel.</p>
        </div>
        <div className="hiw-steps">
          {[
            ['Add your investors & loans', 'Onboard investors with full profiles, upload your agreement template, and create loan records with automatic interest calculations.'],
            ['Agreements get signed, loans go live', 'Generate a populated agreement, send it to the investor and witness, upload the signed copy, and the loan activates automatically.'],
            ['Track everything from one dashboard', 'Repayments become tasks for your team. Staff process and upload proof. You verify and the balance updates in real time.'],
          ].map(([title, desc], i) => (
            <div key={i} className={`hiw-step reveal reveal-delay-${i + 1}`}>
              <div className="hiw-step-num">{i + 1}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
