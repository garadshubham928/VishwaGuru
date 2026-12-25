/**
 * Custom scalable SVG emblem for विश्वगुरु (VishwaGuru):
 * Stylized open book of knowledge + subtle rising golden sun/lotus rays + live AI voice pulse dot.
 */
export default function BrandLogo({ size = 40, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="विश्वगुरु Logo"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <defs>
        <linearGradient id="vgBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e85d04" />
          <stop offset="52%" stopColor="#c2410c" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id="vgGold" x1="16" y1="12" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
      </defs>

      {/* Rounded gem badge */}
      <rect width="64" height="64" rx="17" fill="url(#vgBg)" />
      <rect x="2.2" y="2.2" width="59.6" height="59.6" rx="15" stroke="rgba(254,243,199,0.35)" strokeWidth="1.4" />

      {/* Rising knowledge sun / lotus crown */}
      <circle cx="32" cy="24" r="9.5" fill="url(#vgGold)" opacity="0.95" />
      <path d="M32 8.5V12.2M20.5 13.5L23.2 16.2M43.5 13.5L40.8 16.2M14.5 24H18.2M45.8 24H49.5" stroke="#fef3c7" strokeWidth="2.4" strokeLinecap="round" opacity="0.88" />

      {/* Open book / lotus petals symbolizing VishwaGuru wisdom */}
      <path
        d="M32 34C27 29.5 19.5 29.5 12.5 31.8V47.5C19.5 45.2 26.8 45.8 32 50C37.2 45.8 44.5 45.2 51.5 47.5V31.8C44.5 29.5 37 29.5 32 34Z"
        fill="#fffdf7"
        fillOpacity="0.96"
      />
      <path d="M32 34V50" stroke="#e85d04" strokeWidth="2.2" strokeLinecap="round" />

      {/* Subtle golden spine/globe arc at base */}
      <path d="M22 54.2Q32 58.5 42 54.2" stroke="url(#vgGold)" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />

      {/* Live AI spark dot */}
      <circle cx="32" cy="24" r="3.4" fill="#0f766e" />
    </svg>
  );
}
