import { type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '@/lib/preferences'
import { isTemporary } from '@/lib/homeMedia'
import { cn } from '@/lib/format'

/** Fades and lifts content into view once, when it scrolls into the viewport. Disabled for reduced motion. */
export function Reveal({ children, className, delay = 0, as = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'section' | 'li' }) {
  const reduced = useReducedMotion()
  const Comp = motion[as]
  if (reduced) { const Plain = as; return <Plain className={className}>{children}</Plain> }
  return (
    <Comp className={className} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </Comp>
  )
}

/** Small honest label on stock photography until the boutique uploads its own pictures. */
export function TempPhotoLabel({ src, className }: { src?: string | null; className?: string }) {
  if (!isTemporary(src)) return null
  return (
    <span className={cn('pointer-events-none absolute bottom-2 left-2 z-[1] rounded-[2px] bg-ink/65 px-1.5 py-0.5 text-[0.6rem] font-medium uppercase tracking-[0.12em] text-ivory backdrop-blur-sm', className)}>
      Temporary photo · Pexels
    </span>
  )
}

/** Image that slowly reveals (clip + scale) when scrolled into view; respects reduced motion. */
export function RevealImage({ src, alt, className, imgClassName, sizes, priority, children }: {
  src: string; alt: string; className?: string; imgClassName?: string; sizes?: string; priority?: boolean; children?: ReactNode
}) {
  const reduced = useReducedMotion()
  const small = src.startsWith('/temp-photos/') && !src.includes('-sm.') ? src.replace('.webp', '-sm.webp') : null
  return (
    <div className={cn('relative overflow-hidden bg-sand', className)}>
      <motion.img src={src} srcSet={small ? `${small} 450w, ${src} 675w` : undefined} sizes={sizes} alt={alt}
        loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'auto'}
        className={cn('h-full w-full object-cover', imgClassName)}
        initial={reduced || priority ? false : { scale: 1.08, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      <TempPhotoLabel src={src} />
      {children}
    </div>
  )
}
