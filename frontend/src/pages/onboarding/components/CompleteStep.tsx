import { useNavigate } from 'react-router-dom'
import { useOnboardingStore } from '@/stores/onboarding.store'
import StepPanel from './StepPanel'
import { Building2, FileText, UsersRound, Check, ChevronRight, Lock } from 'lucide-react'

const CHECKLIST = [
  { label: 'Set up workspace & template', done: true, href: null },
  { label: 'Onboard your first investor', done: false, href: '/investors/new' },
  { label: 'Create your first loan agreement', done: false, href: null },
  { label: 'Record your first repayment', done: false, href: null },
  { label: 'Invite an investor to the portal', done: false, href: null },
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
            <div className="ob-cs-icon"><Building2 size={18} /></div>
            <div className="ob-cs-label">Workspace</div>
            <div className="ob-cs-value">Configured <Check size={12} /></div>
          </div>
          <div className="ob-cs-item done">
            <div className="ob-cs-icon"><FileText size={18} /></div>
            <div className="ob-cs-label">Template</div>
            <div className="ob-cs-value">1 template <Check size={12} /></div>
          </div>
          <div className={`ob-cs-item ${groupsSkipped ? 'skipped' : 'done'}`}>
            <div className="ob-cs-icon"><UsersRound size={18} /></div>
            <div className="ob-cs-label">Staff Groups</div>
            <div className="ob-cs-value">
              {groupsSkipped ? 'Skipped' : <>{staffGroups.length} groups <Check size={12} /></>}
            </div>
          </div>
        </div>

        <div className="ob-checklist-preview">
          <div className="ob-cp-title">Getting started checklist</div>
          {CHECKLIST.map((item, i) => {
            const isNext = !item.done && CHECKLIST.slice(0, i).every(c => c.done)
            const isLocked = !item.done && !isNext

            if (isNext && item.href) {
              return (
                <button
                  key={item.label}
                  className="ob-cp-item ob-cp-next"
                  onClick={() => navigate(item.href!)}
                >
                  <div className="ob-cp-dot todo" />
                  <span className="ob-cp-label">{item.label}</span>
                  <ChevronRight size={14} className="ob-cp-arrow" />
                </button>
              )
            }

            return (
              <div key={item.label} className={`ob-cp-item ${isLocked ? 'ob-cp-locked' : ''}`}>
                <div className={`ob-cp-dot ${item.done ? 'done' : 'todo'}`} />
                <span className="ob-cp-label">{item.label}</span>
                {isLocked && <Lock size={12} className="ob-cp-lock-icon" />}
              </div>
            )
          })}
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
