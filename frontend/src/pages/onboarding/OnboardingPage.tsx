import { useCallback, useRef, useState } from 'react'
import axios from 'axios'
import { useUiStore } from '@/stores/ui.store'
import { useAuthStore } from '@/stores/auth.store'
import { useOnboardingStore } from '@/stores/onboarding.store'
import { onboardingApi } from '@/api/onboarding.api'

/** Refresh auth session to pick up updated tenant data (e.g. onboardingCompleted) */
async function refreshAuthSession() {
  try {
    const response = await axios.post('/api/v1/auth/refresh', {}, { withCredentials: true })
    const { accessToken, user, tenant } = response.data.data
    useAuthStore.getState().setAuth(accessToken, user, tenant)
  } catch {
    // silent — worst case user navigates and gets redirected
  }
}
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
  const { currentStep, nextStep, prevStep, skipStep, workspace, agreement, staffGroups, invitees } =
    useOnboardingStore()
  const rightPanelRef = useRef<HTMLDivElement>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isDark =
    theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark')
  }, [isDark, setTheme])

  const scrollToTop = useCallback(() => {
    rightPanelRef.current?.scrollTo(0, 0)
  }, [])

  const handleNext = useCallback(async () => {
    setError(null)
    setSaving(true)

    try {
      switch (currentStep) {
        case 1:
          await onboardingApi.saveWorkspace(workspace)
          break
        case 2:
          await onboardingApi.saveAgreement(agreement)
          break
        case 3:
          await onboardingApi.saveStaffGroups(staffGroups)
          break
        case 4:
          if (invitees.length > 0) {
            await onboardingApi.sendInvitations(invitees)
          }
          await onboardingApi.complete()
          // Refresh auth session so tenant.onboardingCompleted is updated
          await refreshAuthSession()
          break
      }

      nextStep()
      scrollToTop()
    } catch (err: unknown) {
      const axiosMsg = (err as any)?.response?.data?.message
      const msg = axiosMsg || (err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setError(msg)
    } finally {
      setSaving(false)
    }
  }, [currentStep, workspace, agreement, staffGroups, invitees, nextStep, scrollToTop])

  const handlePrev = useCallback(() => {
    setError(null)
    prevStep()
    scrollToTop()
  }, [prevStep, scrollToTop])

  const handleSkip = useCallback(async () => {
    setError(null)
    setSaving(true)

    try {
      // Step 4 (invite) skip also completes onboarding
      if (currentStep === 4) {
        await onboardingApi.complete()
        await refreshAuthSession()
      }

      skipStep()
      scrollToTop()
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      setError(msg)
    } finally {
      setSaving(false)
    }
  }, [currentStep, skipStep, scrollToTop])

  return (
    <div className="onboarding-page">
      <div className="ob-shell">
        <OnboardingSidebar isDark={isDark} toggleTheme={toggleTheme} />

        <main className="ob-right-panel" ref={rightPanelRef}>
          <MobileHeader currentStep={currentStep} isDark={isDark} toggleTheme={toggleTheme} />

          <div className="ob-progress-wrap">
            <div className="ob-progress-fill" style={{ width: `${PROGRESS_MAP[currentStep]}%` }} />
          </div>

          {error && (
            <div className="ob-error-banner">
              {error}
              <button onClick={() => setError(null)} className="ob-error-dismiss">&times;</button>
            </div>
          )}

          <WelcomeStep active={currentStep === 0} onNext={handleNext} />
          <WorkspaceStep active={currentStep === 1} onNext={handleNext} onBack={handlePrev} saving={saving} />
          <AgreementStep active={currentStep === 2} onNext={handleNext} onBack={handlePrev} saving={saving} />
          <StaffGroupsStep active={currentStep === 3} onNext={handleNext} onBack={handlePrev} onSkip={handleSkip} saving={saving} />
          <InviteStaffStep active={currentStep === 4} onNext={handleNext} onBack={handlePrev} onSkip={handleSkip} saving={saving} />
          <CompleteStep active={currentStep === 5} />
        </main>
      </div>
    </div>
  )
}
