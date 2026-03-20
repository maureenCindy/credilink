import { Landmark, FileText, Zap, BarChart3, ShieldCheck, Globe } from 'lucide-react'

const SOLUTIONS = [
  { Icon: Landmark, title: 'Investor management', desc: 'Full investor profiles with KYC documents, next-of-kin, bank details, and multi-currency support — all securely stored and access-controlled.' },
  { Icon: FileText, title: 'Agreement workflow', desc: 'Upload your own templates, auto-generate populated agreements, send for signatures, and activate loans — all in one connected flow.' },
  { Icon: Zap, title: 'Automated repayment tasks', desc: 'Every scheduled repayment becomes an assignable task. Staff process, upload proof, you verify. Nothing falls through the cracks.' },
  { Icon: BarChart3, title: 'Real-time dashboard', desc: 'See your portfolio exposure, repayment pressure index, liquidity position, and upcoming obligations at a glance — every day.' },
  { Icon: ShieldCheck, title: 'Field-level staff permissions', desc: 'Invite team members and control exactly which investor details and loan fields each group can see — down to individual fields.' },
  { Icon: Globe, title: 'Multi-currency support', desc: 'Manage loans across USD, ZAR, GBP, EUR, ZWG and more. Exchange rates are captured at every transaction point.' },
]

export default function SolutionSection() {
  return (
    <section id="solution">
      <div className="container">
        <div className="solution-header reveal">
          <div className="section-tag"><span className="tag tag-light">The Solution</span></div>
          <h2 className="section-title">One platform. Every loan. Total control.</h2>
          <p className="section-sub">RepayIntel replaces the spreadsheet chaos with a structured, automated, and auditable loan management workflow.</p>
        </div>
        <div className="solution-grid">
          {SOLUTIONS.map(({ Icon, title, desc }, i) => (
            <div key={i} className={`solution-card reveal reveal-delay-${(i % 3) + 1}`}>
              <div className="solution-card-icon"><Icon className="h-5 w-5" /></div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
