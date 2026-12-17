import { useCallback, useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import type { ProductImage } from '@/lib/types'
import { catalogueUrl } from '@/lib/supabase'
import { cn } from '@/lib/format'

const VIEW_LABEL: Record<string, string> = { front: 'Front', back: 'Back', side: 'Side', detail: 'Detail', other: '' }

export function Gallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0)
  const [full, setFull] = useState(false)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)

  const go = useCallback((i: number) => {
    const n = (i + images.length) % images.length
    setIndex(n)
    const el = track.current?.children[n] as HTMLElement | undefined
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' })
  }, [images.length])

  // Keep index in sync with touch swipes on the scroll-snap track
  useEffect(() => {
    const el = track.current
    if (!el) return
    const fn = () => { const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== index) setIndex(i) }
    el.addEventListener('scroll', fn, { passive: true })
    return () => el.removeEventListener('scroll', fn)
  }, [index])

  if (!images.length) {
    return <div className="flex aspect-[3/4] items-center justify-center bg-sand font-display text-2xl italic text-ink-muted">Photographs coming soon</div>
  }

  const alt = (img: ProductImage, i: number) => img.alt_text || `${name} — ${VIEW_LABEL[img.view] || `photo ${i + 1}`} view`

  return (
    <div className="flex w-full min-w-0 flex-col-reverse gap-4 self-start lg:flex-row lg:items-start" aria-roledescription="image gallery" aria-label={`${name} photos`}>
      {images.length > 1 && (
        <ul className="no-scrollbar flex gap-3 overflow-x-auto lg:max-h-[80vh] lg:w-20 lg:flex-col lg:overflow-y-auto">
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button type="button" onClick={() => go(i)} aria-label={`Show ${VIEW_LABEL[img.view] ? VIEW_LABEL[img.view].toLowerCase() + ' view' : `photo ${i + 1}`}`} aria-current={i === index}
                className={cn('relative block h-24 w-[4.5rem] overflow-hidden border-2 transition', i === index ? 'border-wine-700' : 'border-transparent opacity-70 hover:opacity-100')}>
                <img src={catalogueUrl(img.thumb_path ?? img.storage_path)} alt="" className="h-full w-full object-cover" loading="lazy" />
                {VIEW_LABEL[img.view] && <span className="absolute inset-x-0 bottom-0 bg-ivory/85 text-center text-[0.6rem] font-semibold uppercase tracking-wider">{VIEW_LABEL[img.view]}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative min-w-0 flex-1">
        <div ref={track} className="no-scrollbar flex aspect-[3/4] snap-x snap-mandatory overflow-x-auto bg-sand" tabIndex={0} aria-label="Swipe or use the arrow buttons to see more photos"
          onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1) } if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1) } }}>
          {images.map((img, i) => (
            <div key={img.id} className="relative h-full w-full shrink-0 snap-start overflow-hidden"
              onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }) }}
              onMouseLeave={() => setZoom(null)}>
              <img src={catalogueUrl(img.storage_path)} alt={alt(img, i)} className="h-full w-full object-cover transition-transform duration-300 ease-out"
                style={zoom && i === index ? { transform: 'scale(1.8)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
                loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} decoding="async" />
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setFull(true)} className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-ivory/90 shadow-sm hover:bg-ivory" aria-label="Open full-screen gallery"><Expand className="size-5" aria-hidden /></button>
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/90 shadow-sm hover:bg-ivory" aria-label="Previous photo"><ChevronLeft className="size-5" aria-hidden /></button>
            <button type="button" onClick={() => go(index + 1)} className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/90 shadow-sm hover:bg-ivory" aria-label="Next photo"><ChevronRight className="size-5" aria-hidden /></button>
            <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-ivory/90 px-3 py-1 text-xs" aria-live="polite">{index + 1} / {images.length}</p>
          </>
        )}
      </div>

      <Dialog.Root open={full} onOpenChange={setFull}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/95" />
          <Dialog.Content className="fixed inset-0 z-50 flex items-center justify-center focus:outline-none"
            onKeyDown={(e) => { if (e.key === 'ArrowRight') setIndex((index + 1) % images.length); if (e.key === 'ArrowLeft') setIndex((index - 1 + images.length) % images.length) }}>
            <Dialog.Title className="sr-only">{name} — full-screen photos</Dialog.Title>
            <Dialog.Description className="sr-only">Use the left and right arrow keys to move between photos. Press Escape to close.</Dialog.Description>
            <img src={catalogueUrl(images[index].storage_path)} alt={alt(images[index], index)} className="max-h-[92dvh] max-w-[96vw] object-contain" />
            <Dialog.Close className="absolute right-4 top-4 flex size-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Close full-screen gallery"><X className="size-6" aria-hidden /></Dialog.Close>
            {images.length > 1 && <>
              <button type="button" onClick={() => setIndex((index - 1 + images.length) % images.length)} className="absolute left-4 flex size-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Previous photo"><ChevronLeft className="size-6" aria-hidden /></button>
              <button type="button" onClick={() => setIndex((index + 1) % images.length)} className="absolute right-4 flex size-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Next photo"><ChevronRight className="size-6" aria-hidden /></button>
              <p className="absolute bottom-5 text-sm text-white/80" aria-live="polite">{index + 1} of {images.length}</p>
            </>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
