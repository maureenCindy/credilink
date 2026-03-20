import { Landmark, FileText, Zap, Camera, BarChart3, Users, Globe, ClipboardList } from 'lucide-react'

const FEATURES = [
  { Icon: Landmark, iconClass: 'icon-teal', title: 'Investor Profiles', desc: 'KYC documents, next-of-kin, bank details, preferred currency and communication channel — all in one place.' },
  { Icon: FileText, iconClass: 'icon-teal', title: 'Loan Agreement Generator', desc: 'Upload your own DOCX or PDF template. RepayIntel merges loan data automatically and sends it for signature.' },
  { Icon: Zap, iconClass: 'icon-green', title: 'Repayment Task Automation', desc: 'Every scheduled repayment generates a task for your team automatically — no manual scheduling needed.' },
  { Icon: Camera, iconClass: 'icon-amber', title: 'Proof of Payment Capture', desc: 'Staff upload payment evidence against every task. You verify before any record is marked paid.' },
  { Icon: BarChart3, iconClass: 'icon-purple', title: 'Repayment Pressure Index', desc: 'Real-time gauge of your liquidity vs upcoming obligations. Know your safe borrow capacity at a glance.' },
  { Icon: Users, iconClass: 'icon-teal', title: 'Staff Permission Groups', desc: 'Invite team members, create permission groups, and control exactly which fields each group can see.' },
  { Icon: Globe, iconClass: 'icon-green', title: 'Multi-Currency', desc: 'USD, ZAR, GBP, EUR, ZWG and more. Exchange rates captured at each transaction point for accurate reporting.' },
  { Icon: ClipboardList, iconClass: 'icon-slate', title: 'Immutable Audit Trail', desc: 'Every action logged — who did what, when, and from where. Nothing gets disputed without a record.' },
]

export default function FeaturesSection() {
  return (
    <section id="features">
      <div className="container">
        <div className="features-header reveal">
          <div className="section-tag"><span className="tag tag-light">Features</span></div>
          <h2 className="section-title">Everything you need to manage private investor loans</h2>
        </div>
        <div className="features-grid">
          {FEATURES.map(({ Icon, iconClass, title, desc }, i) => (
            <div key={i} className={`feature-card reveal reveal-delay-${(i % 4) + 1}`}>
              <div className={`feature-card-icon ${iconClass}`}><Icon className="h-5 w-5" /></div>
              <h4>{title}</h4>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
