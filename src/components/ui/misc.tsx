import type { ReactNode } from 'react'
import { cn } from '@/lib/format'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'wine' | 'gold' | 'success' | 'warning' | 'danger'; className?: string }) {
  const tones = {
    neutral: 'bg-sand text-ink',
    wine: 'bg-wine-700 text-ivory',
    gold: 'bg-[#f3e6c8] text-gold-ink',
    success: 'bg-[#e3f0e5] text-success',
    warning: 'bg-[#fbefd5] text-warning',
    danger: 'bg-[#f8e1e1] text-danger',
  }
  return <span className={cn('inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em]', tones[tone], className)}>{children}</span>
}

/** Paisley-and-dot textile ornament used as a section divider. Decorative only. */
export function Ornament({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 24" className={cn('decor h-5 w-48 text-gold', className)} aria-hidden focusable="false">
      <path d="M0 12h92M148 12h92" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="98" cy="12" r="1.6" fill="currentColor" /><circle cx="142" cy="12" r="1.6" fill="currentColor" />
      <path d="M120 3c6 0 10 4.5 10 9s-4 9-10 9c-2.8 0-5-2.1-5-4.8 0-2.5 2-4.4 4.6-4.4 1.7 0 2.9 1 2.9 2.4" fill="none" stroke="currentColor" strokeWidth="1" />
      <path d="M120 3c-6 0-10 4.5-10 9s4 9 10 9" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <circle cx="120" cy="12" r="1.2" fill="currentColor" />
    </svg>
  )
}

/** Subtle block-print style repeating motif for backgrounds. */
export function MotifPattern({ id = 'ybc-motif', className, opacity = 0.08 }: { id?: string; className?: string; opacity?: number }) {
  return (
    <svg className={cn('decor pointer-events-none absolute inset-0 h-full w-full', className)} aria-hidden focusable="false">
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.8" opacity={opacity * 10}>
            <path d="M28 10c5 0 8 4 8 8s-3 8-8 8c-2.4 0-4-1.7-4-3.8 0-2 1.6-3.5 3.6-3.5" />
            <circle cx="28" cy="18" r="0.9" fill="currentColor" />
            <path d="M0 42h8M48 42h8M28 34v2M28 50v6" />
            <circle cx="4" cy="4" r="1.2" fill="currentColor" /><circle cx="52" cy="4" r="1.2" fill="currentColor" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} style={{ opacity }} />
    </svg>
  )
}

export function SectionHeading({ eyebrow, title, children, align = 'center', as: H = 'h2', id }: { eyebrow?: string; title: string; children?: ReactNode; align?: 'center' | 'left'; as?: 'h1' | 'h2'; id?: string }) {
  return (
    <div className={cn('mb-10 flex flex-col gap-3', align === 'center' ? 'items-center text-center' : 'items-start')}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <H id={id} className="text-4xl font-medium text-wine-900 md:text-5xl">{title}</H>
      {align === 'center' && <Ornament />}
      {children && <div className="max-w-2xl text-ink-muted">{children}</div>}
    </div>
  )
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="relative mx-auto flex max-w-lg flex-col items-center gap-4 overflow-hidden rounded-[2px] border border-line bg-sand/50 px-6 py-14 text-center text-wine-700">
      <MotifPattern id="empty-motif" opacity={0.05} />
      {icon && <div className="relative flex size-16 items-center justify-center rounded-full border border-gold/60 bg-ivory">{icon}</div>}
      <h2 className="relative text-3xl text-wine-900">{title}</h2>
      {children && <div className="relative text-ink-muted">{children}</div>}
      {action && <div className="relative mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-lg rounded-[2px] border border-danger/30 bg-[#fbeeee] p-6 text-center">
      <p className="text-danger">{message}</p>
      {onRetry && <button onClick={onRetry} className="mt-3 text-sm font-semibold text-wine-700 underline underline-offset-4">Try again</button>}
    </div>
  )
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>
}
