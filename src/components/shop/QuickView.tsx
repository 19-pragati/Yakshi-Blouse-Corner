import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Heart, X } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { sortedImages, useSettings } from '@/lib/queries'
import { useCart } from '@/lib/cart'
import { usePrefs } from '@/lib/preferences'
import { cn, discountPercent, formatINR } from '@/lib/format'
import type { Product } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge, Skeleton } from '@/components/ui/misc'

/** Accessible quick-view dialog: see photos, pick a size and add to bag without leaving the page. */
export function QuickView({ slug, open, onOpenChange }: { slug: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t, pick } = usePrefs()
  const cart = useCart()
  const settings = useSettings()
  const [img, setImg] = useState(0)
  const [variantId, setVariantId] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const q = useQuery({
    queryKey: ['product', slug],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select('*, product_images(*), product_variants(*), categories(id, slug, name, name_hi), product_collections(collection_id)')
        .eq('slug', slug).eq('status', 'published').maybeSingle()
      if (error) throw error
      return data as Product | null
    },
  })
  useEffect(() => { if (!open) { setImg(0); setVariantId(null); setError(false) } }, [open])

  const p = q.data
  const images = p ? sortedImages(p) : []
  const variants = (p?.product_variants ?? []).filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order)
  const selected = variants.find((v) => v.id === variantId)
  const price = selected?.price_override_paise ?? p?.price_paise ?? 0
  const off = p ? discountPercent(price, p.compare_at_paise) : null
  const maxQty = Math.min(Number(settings.data?.['checkout.max_qty_per_item'] ?? 5), p?.is_made_to_order ? 5 : (selected?.stock_available ?? 5))

  function add() {
    if (!p) return
    if (!selected) { setError(true); return }
    cart.add({ variantId: selected.id, productId: p.id, slug: p.slug, name: p.name, size: selected.size, colour: selected.colour_name, image: images[0]?.storage_path ?? null, unitPricePaise: price, maxQuantity: Math.max(1, maxQty) })
    toast.success(`${t('added')}: ${p.name} (${selected.size})`, { action: { label: 'View bag', onClick: () => cart.setDrawerOpen(true) } })
    onOpenChange(false)
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-wine-900/45 backdrop-blur-[2px] data-[state=open]:animate-[fadeIn_.25s_ease]" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto bg-ivory shadow-2xl focus:outline-none data-[state=open]:animate-[slideInUp_.4s_var(--ease-silk)] md:inset-auto md:left-1/2 md:top-1/2 md:w-[min(960px,calc(100%-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:data-[state=open]:animate-[fadeIn_.3s_ease]">
          <Dialog.Title className="sr-only">{p ? `Quick view: ${p.name}` : 'Quick view'}</Dialog.Title>
          <Dialog.Description className="sr-only">Choose a size and add this blouse to your bag, or open the full details.</Dialog.Description>
          <Dialog.Close className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-full bg-ivory/90 hover:bg-sand" aria-label={t('close')}><X className="size-5" aria-hidden /></Dialog.Close>
          {q.isLoading || !p ? (
            <div className="grid gap-6 p-6 md:grid-cols-2">{q.isLoading ? <><Skeleton className="aspect-[3/4]" /><div className="flex flex-col gap-3"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-24" /></div></> : <p className="p-6">This blouse is no longer available.</p>}</div>
          ) : (
            <div className="grid md:grid-cols-[1.05fr_1fr]">
              <div className="bg-sand">
                <div className="relative aspect-[3/4]">
                  {images[img] && <img src={catalogueUrl(images[img].storage_path)} alt={images[img].alt_text || `${p.name} photo ${img + 1}`} className="h-full w-full object-cover" />}
                </div>
                {images.length > 1 && (
                  <ul className="flex gap-2 p-3">{images.slice(0, 6).map((im, i) => (
                    <li key={im.id}><button type="button" onClick={() => setImg(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === img}
                      className={cn('h-16 w-12 overflow-hidden border-2', i === img ? 'border-wine-700' : 'border-transparent opacity-70')}><img src={catalogueUrl(im.thumb_path ?? im.storage_path)} alt="" className="h-full w-full object-cover" /></button></li>))}</ul>
                )}
              </div>
              <div className="flex flex-col gap-5 p-6 md:p-8">
                <div>
                  {p.is_made_to_order && <Badge tone="gold" className="mb-2">{t('madeToOrder')}</Badge>}
                  <h2 className="pr-10 text-3xl leading-tight text-wine-900">{pick(p.name, p.name_hi)}</h2>
                  <p className="mt-3 flex items-baseline gap-2"><span className="text-xl font-semibold">{formatINR(price)}</span>
                    {off && <><span className="text-ink-muted line-through" aria-hidden>{formatINR(p.compare_at_paise)}</span><span className="sr-only">, was {formatINR(p.compare_at_paise)}</span><Badge tone="wine">{off}% off</Badge></>}</p>
                </div>
                {p.description && <p className="line-clamp-4 text-sm leading-relaxed text-ink-muted">{p.description}</p>}
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">{t('size')}{selected ? `: ${selected.size}` : ''}</legend>
                  <div className="flex flex-wrap gap-2">{variants.map((v) => {
                    const out = !p.is_made_to_order && v.stock_available <= 0
                    return (
                      <label key={v.id} className={cn('cursor-pointer', out && 'cursor-not-allowed')}>
                        <input type="radio" name="qv-size" className="peer sr-only" disabled={out} checked={variantId === v.id} onChange={() => { setVariantId(v.id); setError(false) }} />
                        <span className={cn('flex h-11 min-w-12 items-center justify-center border px-3 text-sm peer-checked:border-wine-700 peer-checked:bg-wine-700 peer-checked:text-ivory peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-wine-700', out ? 'border-line text-ink-muted line-through' : 'border-line hover:border-wine-700')}>{v.size}{v.colour_name && variants.some((x) => x.colour_name !== v.colour_name) ? ` · ${v.colour_name}` : ''}</span>
                        {out && <span className="sr-only"> — {t('outOfStock')}</span>}
                      </label>)
                  })}</div>
                  {error && <p role="alert" className="mt-2 text-sm text-danger">Please choose a size first.</p>}
                </fieldset>
                <div className="mt-auto flex gap-3">
                  <Button size="lg" className="flex-1" onClick={add} disabled={!p.is_made_to_order && variants.every((v) => v.stock_available <= 0)}>{t('addToBag')}</Button>
                  <Button size="icon" variant="secondary" className="size-14 rounded-[2px]" aria-pressed={cart.wishlist.has(p.id)} aria-label={cart.wishlist.has(p.id) ? 'Remove from wishlist' : 'Save to wishlist'}
                    onClick={async () => { try { await cart.toggleWishlist(p.id) } catch (e) { toast.error(friendlyError(e)) } }}><Heart className={cn('size-5', cart.wishlist.has(p.id) && 'fill-current')} aria-hidden /></Button>
                </div>
                <Link to={`/product/${p.slug}`} onClick={() => onOpenChange(false)} className="inline-flex items-center gap-2 text-sm font-medium text-wine-700 underline-offset-4 hover:underline">See full details, size guide and delivery<ArrowRight className="size-4" aria-hidden /></Link>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
