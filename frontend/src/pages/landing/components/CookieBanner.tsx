import { useState } from 'react'
import { Link } from 'react-router-dom'

export default function CookieBanner() {
  const [visible, setVisible] = useState(true)

  if (!visible) return null

  return (
    <div className="cookie-banner">
      <p className="cookie-text">We use cookies to improve your experience. See our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
      <button className="btn-cookie btn-cookie-decline" onClick={() => setVisible(false)}>Decline</button>
      <button className="btn-cookie btn-cookie-accept" onClick={() => setVisible(false)}>Accept</button>
    </div>
  )
}
