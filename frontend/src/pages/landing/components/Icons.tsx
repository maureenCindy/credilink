// Brand kit Section 03 — 64px icon mark variant
export const BrandMark = ({ size = 28, light = false }: { size?: number; light?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 64 68" fill="none">
    <defs>
      <linearGradient id="bm-shield" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0f3460"/>
        <stop offset="100%" stopColor="#1e3a8a"/>
      </linearGradient>
    </defs>
    {/* Shield body */}
    <path d="M 32 0 L 4 10 L 4 32 C 4 50 18 62 32 66 C 46 62 60 50 60 32 L 60 10 Z"
      fill={light ? 'rgba(255,255,255,0.07)' : 'url(#bm-shield)'}/>
    {/* Left edge — blue */}
    <path d="M 32 0 L 4 10 L 4 32 C 4 50 18 62 32 66"
      fill="none" stroke="#1d4ed8" strokeWidth="1.8" opacity="0.8"/>
    {/* Right edge — emerald */}
    <path d="M 32 0 L 60 10 L 60 32 C 60 50 46 62 32 66"
      fill="none" stroke="#10b981" strokeWidth="1.8" opacity="0.9"/>
    {/* Chevron */}
    <path d="M 26 8 L 32 2 L 38 8"
      fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    {/* ECG pulse line */}
    <polyline points="3,35 9,35 14,24 19,45 23,31 27,38 31,33 35,35 40,35 45,35 49,24 54,35 60,35 65,35"
      fill="none" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
    {/* Centre emerald node */}
    <circle cx="32" cy="35" r="4" fill="#10b981"/>
    <circle cx="32" cy="35" r="1.8" fill="white"/>
  </svg>
)

export const ArrowRight = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

export const SunIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
  </svg>
)

export const MoonIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>
)

export const CloseIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)

export const HamburgerIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
  </svg>
)
