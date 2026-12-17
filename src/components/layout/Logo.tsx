import { Link } from 'react-router-dom'
import { cn } from '@/lib/format'
import { asset } from '@/lib/asset'

/** The boutique's emblem (silhouette in an embroidered blouse, framed by vines and ribbon). */
export function Emblem({ className, variant = 'transparent', alt = '' }: { className?: string; variant?: 'transparent' | 'badge' | 'large'; alt?: string }) {
  const src = asset(variant === 'badge' ? '/brand/logo-badge-480.webp' : variant === 'large' ? '/brand/logo-480.webp' : '/brand/logo-160.webp')
  return (
    <img src={src} srcSet={variant === 'large' ? `${asset('/brand/logo-480.webp')} 480w, ${asset('/brand/logo-960.webp')} 960w` : undefined}
      sizes={variant === 'large' ? '(min-width: 768px) 420px, 80vw' : undefined}
      alt={alt} width={variant === 'transparent' ? 160 : 480} height={variant === 'transparent' ? 161 : 480}
      decoding="async" loading={variant === 'transparent' ? 'eager' : 'lazy'} draggable={false}
      className={cn('h-auto select-none', className)} />
  )
}

/** Compact emblem for loaders and small spaces. Decorative (the page always names the shop in text). */
export function Monogram({ className }: { className?: string }) {
  return <Emblem className={cn('size-9 object-contain', className)} />
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link to="/" className={cn('group flex items-center gap-2.5', light ? 'text-ivory' : 'text-wine-800', className)}>
      <Emblem variant={light ? 'badge' : 'transparent'}
        className={cn('shrink-0 transition-transform duration-500 ease-[var(--ease-silk)] group-hover:scale-[1.04]', light ? 'w-24' : 'w-14 md:w-[4.75rem]')} />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[1.5rem] font-medium italic tracking-tight md:text-[1.65rem]">Yakshi&rsquo;s</span>{' '}
        <span className={cn('mt-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.32em]', light ? 'text-gold' : 'text-gold-ink')}>Blouse Corner</span>
        <span className="sr-only"> — home</span>
      </span>
    </Link>
  )
}
