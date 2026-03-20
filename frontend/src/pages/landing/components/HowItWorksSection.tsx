const STEPS = [
  ['Add your loans', 'Enter your loan details — amount, interest model, disbursement date, maturity — or import from a spreadsheet. RepayIntel supports compounded bullet, simple monthly, and bullet repayment structures.'],
  ['Schedules are generated instantly', 'RepayIntel automatically calculates your full repayment schedule — every instalment, the exact amount, and the running balance — with no manual calculation needed.'],
  ['Set your reminders', 'Choose your notification preferences — email, SMS, in-app — and the lead times you want. RepayIntel will alert you and your investors automatically, on schedule.'],
  ['Track, analyse & optimise', 'As you record payments, your dashboard updates in real time. RepayIntel flags cost-saving opportunities, overdue risks, and portfolio health signals so you always know where you stand.'],
]

export default function HowItWorksSection() {
  return (
    <section id="how-it-works">
      <div className="container hiw-inner">
        <div className="hiw-header reveal">
          <div className="section-tag"><span className="tag tag-light">How It Works</span></div>
          <h2 className="section-title">From first loan to full visibility —<br/>in under <em>ten minutes</em></h2>
        </div>
        <div className="hiw-steps">
          {STEPS.map(([title, desc], i) => (
            <div key={i} className={`hiw-step reveal reveal-delay-${i + 1}`}>
              <div className="hiw-step-num">{String(i + 1).padStart(2, '0')}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
