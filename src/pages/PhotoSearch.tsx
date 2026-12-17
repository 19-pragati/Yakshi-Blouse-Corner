import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Camera, ImageUp, Lock, RotateCcw, Search } from 'lucide-react'
import { supabase, friendlyError } from '@/lib/supabase'
import { PRODUCT_CARD_SELECT } from '@/lib/queries'
import { deltaE, hexToRgb, matchPercent, rgbToHex, sampleColour, type RGB } from '@/lib/colour'
import { validateImageFile } from '@/lib/images'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Product } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/misc'
import { ProductCard } from '@/components/shop/ProductCard'

type Scored = { product: Product; score: number }
const MAX_DELTA = 32 // beyond this a colour is not shown as a "match"

/**
 * Search by photo — colour matching, done entirely in the browser.
 * The photo never leaves the device. Honest about what it does: it matches colour, not pattern or cut.
 */
export default function PhotoSearch() {
  useMeta({ title: 'Search by photo', description: 'Upload a photo of a blouse you love and find designs in matching colours.' })
  const fileRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgData = useRef<ImageData | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [point, setPoint] = useState({ x: 0.5, y: 0.5 })
  const [colour, setColour] = useState<RGB | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const catalogue = useQuery({
    queryKey: ['photo-search-catalogue'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select(PRODUCT_CARD_SELECT).eq('status', 'published').limit(600)
      if (error) throw error
      return data as unknown as (Product & { product_images: { dominant_hex: string | null }[] })[]
    },
  })

  const resample = useCallback((p = point) => {
    const d = imgData.current
    if (!d) return
    const c = sampleColour(d.data, d.width, d.height, p.x * d.width, p.y * d.height, Math.max(6, Math.min(d.width, d.height) * 0.08))
    setColour(c)
  }, [point])

  async function load(file: File) {
    setError(null)
    const problem = validateImageFile(file)
    if (problem) { setError(problem); return }
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      const scale = Math.min(1, 640 / Math.max(bmp.width, bmp.height))
      const c = canvasRef.current!
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(bmp, 0, 0, c.width, c.height)
      bmp.close()
      imgData.current = ctx.getImageData(0, 0, c.width, c.height)
      setPreview(c.toDataURL('image/jpeg', 0.85))
      const start = { x: 0.5, y: 0.45 }
      setPoint(start)
      resample(start)
      track('photo_search')
    } catch {
      setError('We couldn’t open that photo. Please try a JPG or PNG picture.')
    }
  }

  useEffect(() => { resample() }, [point, resample])

  const results: Scored[] = colour && catalogue.data ? catalogue.data.map((p) => {
    const hexes = [...(p.product_images ?? []).map((i) => i.dominant_hex), ...(p.product_variants ?? []).map((v) => v.colour_hex)].filter(Boolean) as string[]
    const score = Math.min(...hexes.map((h) => deltaE(colour, hexToRgb(h)!)), Infinity)
    return { product: p, score }
  }).filter((r) => r.score <= MAX_DELTA).sort((a, b) => a.score - b.score).slice(0, 12) : []

  function choosePoint(e: React.MouseEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    setPoint({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
  }
  function nudge(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 0.1 : 0.03
    const map: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const d = map[e.key]
    if (!d) return
    e.preventDefault()
    setPoint((p) => ({ x: Math.min(0.98, Math.max(0.02, p.x + d[0])), y: Math.min(0.98, Math.max(0.02, p.y + d[1])) }))
  }
  const hex = colour ? rgbToHex(colour) : null

  return (
    <div className="container-page py-10 md:py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">Search by photo</p>
        <h1 className="mt-2 text-4xl text-wine-900 md:text-5xl">Found a blouse you love? Show us.</h1>
        <p className="mt-4 text-ink-muted">Upload or take a photo, tap the blouse, and we’ll find designs in our collection with a matching colour.</p>
        <p className="mt-3 flex items-start gap-2 text-sm text-ink-muted"><Lock className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden />Your photo stays on your device — it is never uploaded or saved.</p>
      </div>

      <canvas ref={canvasRef} className="hidden" aria-hidden />
      <input ref={fileRef} aria-label="Choose a photo" type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = '' }} />
      <input ref={camRef} aria-label="Take a photo" type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = '' }} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
        <section aria-labelledby="ps-photo-h" className="flex flex-col gap-4">
          <h2 id="ps-photo-h" className="sr-only">Your photo</h2>
          {!preview ? (
            <div onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDragLeave={() => setDragOver(false)} onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) load(f) }}
              className={cn('flex aspect-[4/5] flex-col items-center justify-center gap-4 border-2 border-dashed p-8 text-center transition-colors', dragOver ? 'border-wine-700 bg-wine-50' : 'border-line bg-sand/50')}>
              <ImageUp className="size-10 text-gold-ink" aria-hidden />
              <p className="text-ink-muted">Drag a photo here, or</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => fileRef.current?.click()}><ImageUp className="size-4" aria-hidden />Choose a photo</Button>
                <Button variant="secondary" onClick={() => camRef.current?.click()}><Camera className="size-4" aria-hidden />Take a photo</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="relative">
                <button type="button" onClick={choosePoint} onKeyDown={nudge} className="relative block w-full cursor-crosshair overflow-hidden bg-sand"
                  aria-label="Your photo. Click or tap the blouse to pick its colour, or use the arrow keys to move the marker.">
                  <img src={preview} alt="" className="w-full" />
                  <span className="pointer-events-none absolute size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ivory shadow-[0_0_0_2px_rgba(41,37,36,.7)]"
                    style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%`, background: hex ?? 'transparent' }} aria-hidden />
                </button>
              </div>
              <p className="text-sm text-ink-muted">Tap the blouse (not the saree or background) to pick its colour.</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="secondary" size="sm" onClick={() => { setPreview(null); setColour(null); imgData.current = null }}><RotateCcw className="size-4" aria-hidden />Use another photo</Button>
              </div>
            </>
          )}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-wine-700">No photo? Pick a colour instead</summary>
            <label className="mt-3 flex items-center gap-3">Colour<input type="color" value={hex ?? '#722f37'} onChange={(e) => setColour(hexToRgb(e.target.value))} className="h-11 w-16 cursor-pointer border border-line" /></label>
          </details>
        </section>

        <section aria-labelledby="ps-res-h" aria-live="polite">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <h2 id="ps-res-h" className="text-2xl text-wine-900">{colour ? 'Closest colour matches' : 'Matches will appear here'}</h2>
            {hex && <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm"><span className="size-4 rounded-full border border-ink/20" style={{ background: hex }} aria-hidden />Picked colour {hex}</span>}
          </div>
          {colour && <p className="mb-6 text-sm text-ink-muted">Matched by colour only — pattern, neckline and cut aren’t compared yet. Use the filters on the shop page to narrow further.</p>}
          {catalogue.isError ? <ErrorState message={friendlyError(catalogue.error)} onRetry={() => catalogue.refetch()} />
            : !colour ? <div className="flex min-h-48 items-center justify-center border border-dashed border-line p-8 text-center text-ink-muted">Add a photo to see blouses in matching colours.</div>
              : results.length === 0 ? (
                <div className="border border-line bg-sand/50 p-8 text-center">
                  <p className="font-display text-2xl text-wine-900">No close colour match yet</p>
                  <p className="mt-2 text-ink-muted">{catalogue.data?.length ? 'Try tapping another part of the blouse, or browse everything.' : 'Our collection is still being added.'} We can also stitch it in your colour.</p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3"><Button asChild><Link to="/shop"><Search className="size-4" aria-hidden />Browse all blouses</Link></Button><Button asChild variant="secondary"><Link to="/contact">Ask us</Link></Button></div>
                </div>
              ) : (
                <ul className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3">
                  {results.map((r) => (
                    <li key={r.product.id} className="relative">
                      <span className="absolute left-2 top-14 z-[2] rounded-[2px] bg-ink/75 px-2 py-0.5 text-[0.7rem] font-semibold text-ivory">{matchPercent(r.score)}% colour match</span>
                      <ProductCard product={r.product} />
                    </li>
                  ))}
                </ul>
              )}
        </section>
      </div>
    </div>
  )
}
