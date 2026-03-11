import { Building2, FileText, ShieldCheck, Rocket } from 'lucide-react'
import { useAuthStore } from '@/stores/auth.store'
import { BrandMark } from '@/pages/landing/components/Icons'
import StepPanel, { StepFooter } from './StepPanel'
import type { ReactNode } from 'react'

const CHECKLIST_ITEMS: { icon: ReactNode; title: string; desc: string }[] = [
  { icon: <Building2 size={16} />, title: 'Set up your workspace', desc: 'Name, currency, timezone and defaults' },
  { icon: <FileText size={16} />, title: 'Upload a loan template', desc: 'Auto-filled with investor & loan data' },
  { icon: <ShieldCheck size={16} />, title: 'Define staff permissions', desc: 'Control exactly what each role sees' },
  { icon: <Rocket size={16} />, title: 'Start managing loans', desc: 'Onboard investors, create agreements' },
]

const ClockIcon = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 5v3.5l2 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
)

interface Props {
  active: boolean
  onNext: () => void
}

export default function WelcomeStep({ active, onNext }: Props) {
  const user = useAuthStore((s) => s.user)
  const firstName = user?.firstName || 'there'

  return (
    <StepPanel active={active}>
      <div className="ob-welcome-hero">
        <div className="ob-welcome-icon">
          <BrandMark size={40} light />
        </div>
        <div className="ob-welcome-title">Welcome, {firstName}</div>
        <div className="ob-welcome-sub">
          You're just a few steps away from replacing spreadsheets with a fully structured,
          automated loan management system.
        </div>

        <div className="ob-welcome-checklist">
          {CHECKLIST_ITEMS.map((item) => (
            <div key={item.title} className="ob-welcome-item">
              <div className="ob-welcome-item-icon" style={{ color: 'var(--primary)' }}>{item.icon}</div>
              <div className="ob-welcome-item-text">
                <h5>{item.title}</h5>
                <p>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="ob-welcome-eta">
          <ClockIcon />
          Takes about <strong>5 &ndash; 10 minutes</strong> to complete
        </div>
      </div>

      <StepFooter
        onNext={onNext}
        nextLabel="Let's get started &rarr;"
        nextSize="lg"
        showBack={false}
      />
    </StepPanel>
  )
}
