import { User, Building2 } from 'lucide-react'

const INDIVIDUALS = [
  'Manage private investor loans alongside personal debt — in one place',
  'Get plain-language breakdowns of what you owe, what you\'ve paid, and what\'s coming',
  'Reminders that arrive in time — not the morning a payment is already late',
  'Protect your relationships with investors by demonstrating consistent, documented reliability',
  'Understand when early settlement actually saves you money versus when it costs you more',
]

const CORPORATES = [
  'Consolidate all borrowing — private investors, banks, corporate credit facilities — in one view',
  'Cash flow forecasting that accounts for every upcoming repayment obligation',
  'Assign repayment tasks to staff with role-based access and audit trails',
  'Monitor exposure concentration, effective interest rates, and upcoming maturities in real time',
  'Ensure compliance with structured workflows, encrypted storage, and field-level permissions',
]

export default function SolutionSection() {
  return (
    <section id="solution">
      <div className="container">
        <div className="audience-header reveal">
          <div className="section-tag"><span className="tag tag-light">Who It&rsquo;s For</span></div>
          <h2 className="section-title">Built for borrowers who take<br/>their obligations <em>seriously</em></h2>
        </div>

        <div className="audience-stack">
          <div className="audience-card reveal">
            <div className="audience-card-label">For Individuals</div>
            <div className="audience-card-heading">
              <div className="audience-card-icon audience-icon-individual">
                <User className="h-5 w-5" />
              </div>
              <h3>Personal borrowers &amp; diaspora investors</h3>
            </div>
            <ul className="audience-list">
              {INDIVIDUALS.map((item, i) => (
                <li key={i}>
                  <svg className="audience-check" viewBox="0 0 16 16" fill="none" width="16" height="16"><path d="M3 8.5l3.5 3.5L13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="audience-card reveal">
            <div className="audience-card-label">For Corporates &amp; SMEs</div>
            <div className="audience-card-heading">
              <div className="audience-card-icon audience-icon-corporate">
                <Building2 className="h-5 w-5" />
              </div>
              <h3>Businesses with multiple loan obligations</h3>
            </div>
            <ul className="audience-list">
              {CORPORATES.map((item, i) => (
                <li key={i}>
                  <svg className="audience-check" viewBox="0 0 16 16" fill="none" width="16" height="16"><path d="M3 8.5l3.5 3.5L13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
