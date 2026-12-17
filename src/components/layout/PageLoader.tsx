import { Monogram } from './Logo'

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <Monogram className="size-14 animate-pulse text-gold-ink" />
      <span className="sr-only">{label}…</span>
    </div>
  )
}
