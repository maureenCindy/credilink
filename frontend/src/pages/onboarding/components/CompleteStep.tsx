import { useNavigate } from 'react-router-dom'
import { useOnboardingStore } from '@/stores/onboarding.store'
import StepPanel from './StepPanel'

const CHECKLIST = [
  { label: 'Set up workspace & template', done: true },
  { label: 'Onboard your first investor', done: false },
  { label: 'Create your first loan agreement', done: false },
  { label: 'Record your first repayment', done: false },
  { label: 'Invite an investor to the portal', done: false },
]

const CheckIcon = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
    <path d="M8 20l8 8 16-16" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

interface Props {
  active: boolean
}

export default function CompleteStep({ active }: Props) {
  const navigate = useNavigate()
  const { skippedSteps, staffGroups, reset } = useOnboardingStore()

  const groupsSkipped = skippedSteps.has(3)

  const handleDashboard = () => {
    reset()
    navigate('/dashboard', { replace: true })
  }

  const handleTour = () => {
    reset()
    navigate('/dashboard?tour=true', { replace: true })
  }

  return (
    <StepPanel active={active}>
      <div className="ob-complete-wrap">
        <div className="ob-complete-anim">
          <CheckIcon />
        </div>
        <div className="ob-complete-title">You're all set!</div>
        <div className="ob-complete-sub">
          Your workspace is ready. Head to your dashboard to onboard your first investor
          and create your first loan agreement.
        </div>

        <div className="ob-complete-summary">
          <div className="ob-cs-item done">
            <div className="ob-cs-icon">{'\uD83C\uDFE2'}</div>
            <div className="ob-cs-label">Workspace</div>
            <div className="ob-cs-value">Configured {'\u2713'}</div>
          </div>
          <div className="ob-cs-item done">
            <div className="ob-cs-icon">{'\uD83D\uDCC4'}</div>
            <div className="ob-cs-label">Template</div>
            <div className="ob-cs-value">1 template {'\u2713'}</div>
          </div>
          <div className={`ob-cs-item ${groupsSkipped ? 'skipped' : 'done'}`}>
            <div className="ob-cs-icon">{'\uD83D\uDC65'}</div>
            <div className="ob-cs-label">Staff Groups</div>
            <div className="ob-cs-value">
              {groupsSkipped ? 'Skipped' : `${staffGroups.length} groups \u2713`}
            </div>
          </div>
        </div>

        <div className="ob-checklist-preview">
          <div className="ob-cp-title">Getting started checklist</div>
          {CHECKLIST.map((item) => (
            <div key={item.label} className="ob-cp-item">
              <div className={`ob-cp-dot ${item.done ? 'done' : 'todo'}`} />
              {item.label}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <button className="ob-btn ob-btn-emerald ob-btn-lg" onClick={handleDashboard}>
            Go to Dashboard &rarr;
          </button>
          <button className="ob-btn ob-btn-outline ob-btn-lg" onClick={handleTour}>
            Take a product tour
          </button>
        </div>
      </div>
    </StepPanel>
  )
}
