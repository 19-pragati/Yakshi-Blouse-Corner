import { Link } from 'react-router-dom'
import { cn } from '@/lib/format'

export function Monogram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('size-9', className)} aria-hidden focusable="false">
      <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />
      <circle cx="20" cy="20" r="15.5" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1 2.2" opacity="0.7" />
      <text x="20" y="27" textAnchor="middle" fontFamily="'Cormorant Garamond Variable', serif" fontStyle="italic" fontSize="21" fill="currentColor">Y</text>
    </svg>
  )
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link to="/" className={cn('group flex items-center gap-2.5', light ? 'text-ivory' : 'text-wine-800', className)}>
      <Monogram className={light ? 'text-gold' : 'text-gold-ink'} />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[1.65rem] italic font-medium tracking-tight">Yakshi&rsquo;s</span>{' '}
        <span className={cn('mt-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.32em]', light ? 'text-gold' : 'text-gold-ink')}>Blouse Corner</span>
        <span className="sr-only"> — home</span>
      </span>
    </Link>
  )
}
