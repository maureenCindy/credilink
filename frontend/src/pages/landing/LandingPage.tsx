import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import { useOnboardingStore } from '@/stores/onboarding.store'
import Navbar from './components/Navbar'
import MobileDrawer from './components/MobileDrawer'
import HeroSection from './components/HeroSection'
import ProblemSection from './components/ProblemSection'
import SolutionSection from './components/SolutionSection'
import HowItWorksSection from './components/HowItWorksSection'
import FeaturesSection from './components/FeaturesSection'
import ScreenshotsSection from './components/ScreenshotsSection'
import PricingSection from './components/PricingSection'
import TrustSection from './components/TrustSection'
import FaqSection from './components/FaqSection'
import AuthSection from './components/AuthSection'
import Footer from './components/Footer'
import CookieBanner from './components/CookieBanner'
import './landing.css'

export default function LandingPage() {
  const navigate = useNavigate()
  const { accessToken: token, isBootstrapping } = useAuthStore()
  const { theme, setTheme } = useUiStore()
  const [navScrolled, setNavScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Redirect if already authenticated (wait for bootstrap to finish first)
  useEffect(() => {
    if (isBootstrapping) return
    if (token) {
      const user = useAuthStore.getState().user
      if (user?.role === 'OWNER') {
        const { completedSteps } = useOnboardingStore.getState()
        const onboardingDone = completedSteps.has(1) && completedSteps.has(2)
        navigate(onboardingDone ? '/dashboard' : '/onboarding', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    }
  }, [token, isBootstrapping, navigate])

  // Scroll effects
  useEffect(() => {
    const handleScroll = () => setNavScrolled(window.scrollY > 40)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Scroll reveal
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('visible')
        })
      },
      { threshold: 0.12 }
    )
    document.querySelectorAll('.landing-page .reveal').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark')
  }, [isDark, setTheme])

  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  return (
    <div className="landing-page">
      <Navbar
        navScrolled={navScrolled}
        isDark={isDark}
        mobileMenuOpen={mobileMenuOpen}
        toggleTheme={toggleTheme}
        scrollTo={scrollTo}
        setMobileMenuOpen={setMobileMenuOpen}
      />
      <MobileDrawer
        open={mobileMenuOpen}
        isDark={isDark}
        toggleTheme={toggleTheme}
        scrollTo={scrollTo}
        onClose={() => setMobileMenuOpen(false)}
      />
      <HeroSection scrollTo={scrollTo} />
      <ProblemSection />
      <SolutionSection />
      <HowItWorksSection />
      <FeaturesSection />
      <ScreenshotsSection />
      <PricingSection scrollTo={scrollTo} />
      <TrustSection />
      <FaqSection scrollTo={scrollTo} />
      <AuthSection />
      <Footer isDark={isDark} scrollTo={scrollTo} />
      <CookieBanner />
    </div>
  )
}
