import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import Navbar from './components/Navbar'
import MobileDrawer from './components/MobileDrawer'
import HeroSection from './components/HeroSection'
import ProblemSection from './components/ProblemSection'
import SolutionSection from './components/SolutionSection'
import HowItWorksSection from './components/HowItWorksSection'
import FeaturesSection from './components/FeaturesSection'
import PricingSection from './components/PricingSection'
import TrustSection from './components/TrustSection'
import FaqSection from './components/FaqSection'
import ContactSection from './components/ContactSection'
import AuthSection from './components/AuthSection'
import Footer from './components/Footer'
import './landing.css'

export default function LandingPage() {
  const navigate = useNavigate()
  const { accessToken: token, isBootstrapping } = useAuthStore()
  const { setTheme } = useUiStore()
  const [navScrolled, setNavScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Auto dark mode: follow system preference on landing page
  useEffect(() => {
    const savedTheme = useUiStore.getState().theme
    setTheme('system')
    return () => { setTheme(savedTheme) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Listen for system preference changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => {
      document.documentElement.classList.toggle('dark', mq.matches)
    }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  // Redirect if already authenticated (wait for bootstrap to finish first)
  useEffect(() => {
    if (isBootstrapping) return
    if (token) {
      const { user, tenant } = useAuthStore.getState()
      if (user?.role === 'OWNER' && !tenant?.onboardingCompleted) {
        navigate('/onboarding', { replace: true })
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

  const scrollTo = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  return (
    <div className="landing-page">
      <Navbar
        navScrolled={navScrolled}
        mobileMenuOpen={mobileMenuOpen}
        scrollTo={scrollTo}
        setMobileMenuOpen={setMobileMenuOpen}
      />
      <MobileDrawer
        open={mobileMenuOpen}
        scrollTo={scrollTo}
        onClose={() => setMobileMenuOpen(false)}
      />
      <HeroSection scrollTo={scrollTo} />
      <ProblemSection />
      <SolutionSection />
      <HowItWorksSection />
      <FeaturesSection />
      <PricingSection scrollTo={scrollTo} />
      <TrustSection />
      <FaqSection scrollTo={scrollTo} />
      <ContactSection />
      <AuthSection />
      <Footer scrollTo={scrollTo} />
    </div>
  )
}
