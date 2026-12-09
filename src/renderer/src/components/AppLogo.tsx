import { cn } from '@/lib/utils'

/** The app mark: a stack of envelopes in an indigo tile. Mirrors resources/icon.svg. */
export function AppLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn('size-16', className)} aria-hidden>
      <defs>
        <linearGradient id="logo-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6d7cff" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#logo-bg)" />
      <rect x="132" y="118" width="248" height="164" rx="22" fill="#fff" opacity="0.28" />
      <rect x="114" y="150" width="284" height="186" rx="24" fill="#fff" opacity="0.5" />
      <rect x="96" y="186" width="320" height="212" rx="28" fill="#fff" />
      <path d="M112 212 L256 306 L400 212" fill="none" stroke="#4f46e5" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
