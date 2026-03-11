import { useOnboardingStore, type OnboardingStep } from '@/stores/onboarding.store'
import { BrandMark } from '@/pages/landing/components/Icons'
import { SunIcon, MoonIcon } from '@/pages/landing/components/Icons'

const STEPS = [
  { label: 'Welcome', sublabel: "What's coming up" },
  { label: 'Workspace Setup', sublabel: 'Organisation details', badge: 'required' as const },
  { label: 'Loan Agreement Template', sublabel: 'Upload or pick a starter', badge: 'required' as const },
  { label: 'Staff Groups', sublabel: 'Permissions & field access', badge: 'optional' as const },
  { label: 'Invite Staff', sublabel: 'Add your team members', badge: 'optional' as const },
  { label: 'All Done!', sublabel: 'Go to your dashboard' },
]

const CheckIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

interface Props {
  isDark: boolean
  toggleTheme: () => void
}

export default function OnboardingSidebar({ isDark, toggleTheme }: Props) {
  const { currentStep, completedSteps } = useOnboardingStore()

  return (
    <aside className="ob-sidebar">
      <div className="ob-brand">
        <BrandMark size={36} />
        <div className="ob-brand-name">Repay<span>Intel</span></div>
      </div>

      <nav className="ob-stepper">
        {STEPS.map((step, i) => {
          const isDone = completedSteps.has(i)
          const isActive = i === currentStep
          const cls = [
            'ob-step-item',
            isDone && !isActive ? 'done' : '',
            isActive ? 'active' : '',
          ].filter(Boolean).join(' ')

          return (
            <div key={i} className={cls}>
              <div className="ob-step-dot">
                {isDone && !isActive ? <CheckIcon /> : <span>{i + 1}</span>}
              </div>
              <div className="ob-step-text">
                <div className="ob-step-label">{step.label}</div>
                <div className="ob-step-sublabel">{step.sublabel}</div>
              </div>
              {step.badge && (
                <span className={`ob-step-badge ${step.badge}`}>
                  {step.badge === 'required' ? 'Required' : 'Optional'}
                </span>
              )}
            </div>
          )
        })}
      </nav>

      <div className="ob-theme-row">
        <button className="ob-theme-btn" onClick={toggleTheme}>
          {isDark ? <MoonIcon size={13} /> : <SunIcon size={13} />}
          <span>{isDark ? 'Dark mode' : 'Light mode'}</span>
        </button>
      </div>

      <div className="ob-sidebar-footer">
        Need help? <a href="/terms">Setup guide</a> · <a href="mailto:support@repayintel.com">Contact support</a>
      </div>
    </aside>
  )
}

export function MobileHeader({ currentStep, isDark, toggleTheme }: { currentStep: OnboardingStep; isDark: boolean; toggleTheme: () => void }) {
  return (
    <div className="ob-mobile-header">
      <div className="ob-brand" style={{ marginBottom: 0 }}>
        <BrandMark size={28} />
        <div className="ob-brand-name" style={{ fontSize: 18 }}>Repay<span>Intel</span></div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="ob-mobile-step-indicator">Step {currentStep + 1} of 6</span>
        <button className="ob-theme-btn" onClick={toggleTheme}>
          {isDark ? <MoonIcon size={13} /> : <SunIcon size={13} />}
        </button>
      </div>
    </div>
  )
}
