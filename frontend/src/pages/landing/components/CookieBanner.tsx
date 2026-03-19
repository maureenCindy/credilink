import { useState } from 'react'
import { Link } from 'react-router-dom'

const STORAGE_KEY = 'repayintel-cookie-consent'

export default function CookieBanner() {
  const [visible, setVisible] = useState(() => !localStorage.getItem(STORAGE_KEY))

  if (!visible) return null

  const handleDismiss = (choice: 'accepted' | 'declined') => {
    localStorage.setItem(STORAGE_KEY, choice)
    setVisible(false)
  }

  return (
    <div className="cookie-banner">
      <p className="cookie-text">We use cookies to improve your experience. See our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
      <button className="btn-cookie btn-cookie-decline" onClick={() => handleDismiss('declined')}>Decline</button>
      <button className="btn-cookie btn-cookie-accept" onClick={() => handleDismiss('accepted')}>Accept</button>
    </div>
  )
}
