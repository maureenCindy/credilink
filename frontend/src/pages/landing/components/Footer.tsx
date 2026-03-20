import { Link } from 'react-router-dom'
import { BrandMark } from './Icons'

interface FooterProps {
  scrollTo: (id: string) => void
}

export default function Footer({ scrollTo }: FooterProps) {
  return (
    <footer>
      <div className="container">
        <div className="footer-inner">
          <div className="footer-brand">
            <a href="#" className="nav-logo" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
              <div className="nav-logo-mark">
                <BrandMark size={28} />
              </div>
              <div className="nav-logo-content">
                <span className="nav-logo-text">Repay<span className="logo-accent">Intel</span></span>
                <span className="nav-logo-tagline">Intelligent Repayment</span>
              </div>
            </a>
            <p>Intelligent repayment management for private investors, investment clubs, and fund managers worldwide.</p>
          </div>
          <div className="footer-col">
            <h5>Product</h5>
            <ul>
              <li><a href="#features" onClick={(e) => { e.preventDefault(); scrollTo('features') }}>Features</a></li>
              <li><a href="#pricing" onClick={(e) => { e.preventDefault(); scrollTo('pricing') }}>Pricing</a></li>
              <li><a href="#how-it-works" onClick={(e) => { e.preventDefault(); scrollTo('how-it-works') }}>How it Works</a></li>
              <li><a href="#">Changelog</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h5>Support</h5>
            <ul>
              <li><a href="#contact" onClick={(e) => { e.preventDefault(); scrollTo('contact') }}>Contact Us</a></li>
              <li><a href="#faq" onClick={(e) => { e.preventDefault(); scrollTo('faq') }}>FAQ</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h5>Legal</h5>
            <ul>
              <li><Link to="/terms">Terms of Service</Link></li>
              <li><Link to="/privacy-policy">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 RepayIntel. All rights reserved.</p>
          <div className="footer-bottom-links">
            <Link to="/terms">Terms</Link>
            <Link to="/privacy-policy">Privacy</Link>
            <a href="#contact" onClick={(e) => { e.preventDefault(); scrollTo('contact') }}>Contact</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
