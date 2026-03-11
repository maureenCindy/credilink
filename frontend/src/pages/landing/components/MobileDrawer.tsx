import { SunIcon, MoonIcon } from './Icons'

interface MobileDrawerProps {
  open: boolean
  isDark: boolean
  toggleTheme: () => void
  scrollTo: (id: string) => void
  onClose: () => void
}

export default function MobileDrawer({ open, isDark, toggleTheme, scrollTo, onClose }: MobileDrawerProps) {
  const handleNav = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    onClose()
    scrollTo(id)
  }

  return (
    <>
      {open && <div className="mobile-overlay" onClick={onClose} />}
      <div className={`mobile-drawer ${open ? 'open' : ''}`}>
        <ul className="mobile-drawer-links">
          <li><a href="#features" onClick={handleNav('features')}>Features</a></li>
          <li><a href="#how-it-works" onClick={handleNav('how-it-works')}>How it Works</a></li>
          <li><a href="#pricing" onClick={handleNav('pricing')}>Pricing</a></li>
        </ul>
        <div className="mobile-drawer-actions">
          <a href="#auth-section" className="mobile-drawer-signin" onClick={handleNav('auth-section')}>Sign In</a>
          <a href="#auth-section" className="mobile-drawer-cta" onClick={handleNav('auth-section')}>Try Free</a>
          <button className="mobile-drawer-theme" onClick={toggleTheme}>
            {isDark ? <><SunIcon size={16} /> Light Mode</> : <><MoonIcon size={16} /> Dark Mode</>}
          </button>
        </div>
      </div>
    </>
  )
}
