import { BrandMark, CloseIcon, HamburgerIcon } from './Icons'

interface NavbarProps {
  navScrolled: boolean
  mobileMenuOpen: boolean
  scrollTo: (id: string) => void
  setMobileMenuOpen: (open: boolean) => void
}

export default function Navbar({
  navScrolled, mobileMenuOpen, scrollTo, setMobileMenuOpen,
}: NavbarProps) {
  return (
    <nav id="navbar" className={navScrolled ? 'scrolled' : ''}>
      <div className="nav-inner">
        <a href="#" className="nav-logo" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
          <div className="nav-logo-mark">
            <BrandMark size={28} />
          </div>
          <div className="nav-logo-content">
            <span className="nav-logo-text">Repay<span className="logo-accent">Intel</span></span>
            <span className="nav-logo-tagline">Intelligent Repayment</span>
          </div>
        </a>
        <ul className="nav-links">
          <li><a href="#features" onClick={(e) => { e.preventDefault(); scrollTo('features') }}>Features</a></li>
          <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>How it Works</a></li>
          <li><a href="#solution" onClick={(e) => { e.preventDefault(); scrollTo('solution') }}>Who Is It For</a></li>
          <li><a href="#trust" onClick={(e) => { e.preventDefault(); scrollTo('trust') }}>Testimonials</a></li>
          <li><a href="#pricing" onClick={(e) => { e.preventDefault(); scrollTo('pricing') }}>Pricing</a></li>
          <li><a href="#contact" onClick={(e) => { e.preventDefault(); scrollTo('contact') }}>Contact Us</a></li>
        </ul>
        <div className="nav-actions">
          <a href="#auth-section" className="btn-nav-signin" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>Sign In</a>
          <a href="#auth-section" className="btn-nav-cta" onClick={(e) => { e.preventDefault(); scrollTo('auth-section') }}>Try Free</a>
        </div>
        <button
          className="nav-mobile-toggle"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <CloseIcon /> : <HamburgerIcon />}
        </button>
      </div>
    </nav>
  )
}
