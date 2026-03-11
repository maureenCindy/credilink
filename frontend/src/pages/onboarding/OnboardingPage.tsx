import { useCallback, useRef } from 'react'
import { useUiStore } from '@/stores/ui.store'
import { useOnboardingStore } from '@/stores/onboarding.store'
import OnboardingSidebar, { MobileHeader } from './components/OnboardingSidebar'
import WelcomeStep from './components/WelcomeStep'
import WorkspaceStep from './components/WorkspaceStep'
import AgreementStep from './components/AgreementStep'
import StaffGroupsStep from './components/StaffGroupsStep'
import InviteStaffStep from './components/InviteStaffStep'
import CompleteStep from './components/CompleteStep'
import './onboarding.css'

const PROGRESS_MAP = [16, 32, 48, 64, 82, 100]

export default function OnboardingPage() {
  const { theme, setTheme } = useUiStore()
  const { currentStep, nextStep, prevStep, skipStep } = useOnboardingStore()
  const rightPanelRef = useRef<HTMLDivElement>(null)

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark')
  }, [isDark, setTheme])

  const handleNext = useCallback(() => {
    nextStep()
    rightPanelRef.current?.scrollTo(0, 0)
  }, [nextStep])

  const handlePrev = useCallback(() => {
    prevStep()
    rightPanelRef.current?.scrollTo(0, 0)
  }, [prevStep])

  const handleSkip = useCallback(() => {
    skipStep()
    rightPanelRef.current?.scrollTo(0, 0)
  }, [skipStep])

  return (
    <div className="onboarding-page">
      <div className="ob-shell">
        <OnboardingSidebar isDark={isDark} toggleTheme={toggleTheme} />

        <main className="ob-right-panel" ref={rightPanelRef}>
          <MobileHeader currentStep={currentStep} isDark={isDark} toggleTheme={toggleTheme} />

          <div className="ob-progress-wrap">
            <div className="ob-progress-fill" style={{ width: `${PROGRESS_MAP[currentStep]}%` }} />
          </div>

          <WelcomeStep active={currentStep === 0} onNext={handleNext} />
          <WorkspaceStep active={currentStep === 1} onNext={handleNext} onBack={handlePrev} />
          <AgreementStep active={currentStep === 2} onNext={handleNext} onBack={handlePrev} />
          <StaffGroupsStep active={currentStep === 3} onNext={handleNext} onBack={handlePrev} onSkip={handleSkip} />
          <InviteStaffStep active={currentStep === 4} onNext={handleNext} onBack={handlePrev} onSkip={handleSkip} />
          <CompleteStep active={currentStep === 5} />
        </main>
      </div>
    </div>
  )
}
