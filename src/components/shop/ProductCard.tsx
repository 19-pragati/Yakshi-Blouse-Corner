import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Eye, Heart, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import type { Product } from '@/lib/types'
import { catalogueUrl, friendlyError } from '@/lib/supabase'
import { sortedImages, stockState } from '@/lib/queries'
import { cn, discountPercent, formatINR } from '@/lib/format'
import { useCart } from '@/lib/cart'
import { usePrefs, useReducedMotion } from '@/lib/preferences'
import { Badge, Skeleton } from '@/components/ui/misc'
import { QuickView } from './QuickView'

const NEW_DAYS = 21
export const isNewArrival = (p: Pick<Product, 'published_at'>) => Boolean(p.published_at && Date.now() - new Date(p.published_at).getTime() < NEW_DAYS * 864e5)

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const cart = useCart()
  const { t, pick } = usePrefs()
  const reduced = useReducedMotion()
  const [quick, setQuick] = useState(false)
  const images = sortedImages(product)
  const front = images.find((i) => i.view === 'front') ?? images[0]
  const back = images.find((i) => i.view === 'back' && i.id !== front?.id) ?? images.find((i) => i.id !== front?.id)
  const off = discountPercent(product.price_paise, product.compare_at_paise)
  const stock = stockState(product)
  const loved = cart.wishlist.has(product.id)
  const name = pick(product.name, product.name_hi)
  const variants = (product.product_variants ?? []).filter((v) => v.is_active)
  const swatches = Array.from(new Map(variants.filter((v) => v.colour_hex).map((v) => [v.colour_hex, v])).values()).slice(0, 5)
  const singleColour = new Set(variants.map((v) => v.colour_name ?? '')).size <= 1
  const quickSizes = singleColour ? variants : []

  async function onLove() {
    try { const now = await cart.toggleWishlist(product.id); toast.success(now ? `${name} saved to your wishlist` : 'Removed from your wishlist') }
    catch (e) { toast.error(friendlyError(e)) }
  }

  function quickAdd(vId: string) {
    const v = variants.find((x) => x.id === vId)!
    cart.add({ variantId: v.id, productId: product.id, slug: product.slug, name: product.name, size: v.size, colour: v.colour_name,
      image: front?.storage_path ?? null, unitPricePaise: v.price_override_paise ?? product.price_paise, maxQuantity: product.is_made_to_order ? 5 : Math.max(1, Math.min(5, v.stock_available)) })
    toast.success(`${t('added')}: ${product.name} (${v.size})`, { action: { label: 'View bag', onClick: () => cart.setDrawerOpen(true) } })
  }

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[3/4] overflow-hidden bg-sand">
        <Link to={`/product/${product.slug}`} className="absolute inset-0" tabIndex={-1} aria-hidden>
          {front ? (
            <>
              <img src={catalogueUrl(front.storage_path)} alt="" width={600} height={800} loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'auto'}
                className={cn('absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-[var(--ease-silk)]', back && 'md:group-hover:opacity-0', !reduced && 'group-hover:scale-[1.04]')} />
              {back && <img src={catalogueUrl(back.storage_path)} alt="" loading="lazy" decoding="async" width={600} height={800}
                className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-[900ms] ease-[var(--ease-silk)] group-hover:opacity-100 md:block" />}
            </>
          ) : <div className="flex h-full items-center justify-center font-display text-xl italic text-ink-muted">Photo coming soon</div>}
        </Link>

        {/* At most two badges, all based on real data: availability/discount, then one highlight */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {stock === 'out' ? <Badge>{t('outOfStock')}</Badge> : off ? <Badge tone="wine">{off}% off</Badge> : null}
          {stock !== 'out' && (stock === 'mto' ? <Badge tone="gold">{t('madeToOrder')}</Badge>
            : isNewArrival(product) ? <Badge tone="neutral" className="bg-ivory/95">New</Badge>
              : product.is_bestseller ? <Badge tone="gold">Bestseller</Badge> : null)}
        </div>

        <motion.button type="button" onClick={onLove} whileTap={reduced ? undefined : { scale: 0.8 }}
          className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full bg-ivory/90 text-wine-700 shadow-sm backdrop-blur transition hover:bg-ivory"
          aria-pressed={loved} aria-label={loved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}>
          <motion.span key={String(loved)} initial={reduced ? false : { scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 14 }}>
            <Heart className={cn('size-5', loved && 'fill-wine-700')} aria-hidden />
          </motion.span>
        </motion.button>

        {/* Desktop: quick add sizes + quick view slide up on hover or keyboard focus */}
        {stock !== 'out' && (
          <div className="absolute inset-x-0 bottom-0 hidden translate-y-full flex-col gap-2 bg-ivory/95 p-3 backdrop-blur transition-transform duration-500 ease-[var(--ease-silk)] group-focus-within:translate-y-0 group-hover:translate-y-0 md:flex">
            {quickSizes.length > 0 && (
              <div role="group" aria-label={`Quick add ${name} — choose a size`} className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-ink-muted">Quick add</span>
                {quickSizes.map((v) => {
                  const out = !product.is_made_to_order && v.stock_available <= 0
                  return <button key={v.id} type="button" disabled={out} onClick={() => quickAdd(v.id)} aria-label={`Add size ${v.size} to bag${out ? ' (sold out)' : ''}`}
                    className="h-9 min-w-9 border border-line px-2 text-xs font-medium transition hover:border-wine-700 hover:bg-wine-700 hover:text-ivory disabled:cursor-not-allowed disabled:text-ink-muted disabled:line-through disabled:hover:bg-transparent">{v.size}</button>
                })}
              </div>
            )}
            <button type="button" onClick={() => setQuick(true)} className="flex h-9 items-center justify-center gap-2 border border-wine-700 text-xs font-semibold uppercase tracking-[0.14em] text-wine-700 hover:bg-wine-700 hover:text-ivory">
              <Eye className="size-4" aria-hidden />Quick view<span className="sr-only">: {name}</span>
            </button>
          </div>
        )}
        {/* Touch: a visible button instead of hover */}
        <button type="button" onClick={() => setQuick(true)} className="absolute bottom-2 right-2 flex size-11 items-center justify-center rounded-full bg-ivory/95 text-wine-800 shadow-sm md:hidden" aria-label={`Quick view and add ${name}`}>
          <Plus className="size-5" aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-1 pt-4">
        {product.fabric && <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-gold-ink">{product.fabric}</p>}
        <h3 className="font-display text-[1.3rem] leading-snug text-ink">
          <Link to={`/product/${product.slug}`} className="hover:text-wine-700">{name}</Link>
        </h3>
        <p className="flex items-baseline gap-2 text-[0.95rem]">
          <span className="font-semibold text-ink">{formatINR(product.price_paise)}</span>
          {off && <><span className="text-sm text-ink-muted line-through" aria-hidden>{formatINR(product.compare_at_paise)}</span><span className="sr-only">, was {formatINR(product.compare_at_paise)}</span></>}
        </p>
        {stock === 'low' && <p className="text-xs font-medium text-warning">Few pieces left</p>}
        {swatches.length > 1 && (
          <ul className="mt-1 flex gap-1.5" aria-label={`Available colours: ${swatches.map((v) => v.colour_name).filter(Boolean).join(', ')}`}>
            {swatches.map((v) => <li key={v.id} className="size-4 rounded-full border border-ink/15" style={{ background: v.colour_hex! }} title={v.colour_name ?? undefined} />)}
          </ul>
        )}
      </div>
      {quick && <QuickView slug={product.slug} open={quick} onOpenChange={setQuick} />}
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton className="aspect-[3/4] w-full" />
      <Skeleton className="h-3 w-1/4" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  )
}

export function ProductGrid({ products, loading, skeletons = 8, className }: { products?: Product[]; loading?: boolean; skeletons?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6', className)} aria-busy={loading || undefined}>
      {loading ? Array.from({ length: skeletons }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  )
}

/** Horizontally scrolling product row (swipe on phones, arrow buttons on desktop). */
export function ProductRail({ products, loading, label }: { products?: Product[]; loading?: boolean; label: string }) {
  const ref = useRef<HTMLUListElement>(null)
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <div className="relative">
      <ul ref={ref} aria-label={label} aria-busy={loading || undefined}
        className="no-scrollbar -mx-[clamp(1rem,4vw,3rem)] flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-[clamp(1rem,4vw,3rem)] px-[clamp(1rem,4vw,3rem)] pb-2 sm:gap-5">
        {(loading ? Array.from({ length: 4 }, () => null) : products ?? []).map((p, i) => (
          <li key={p?.id ?? i} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%]">{p ? <ProductCard product={p} /> : <ProductCardSkeleton />}</li>
        ))}
      </ul>
      {(products?.length ?? 0) > 4 && <>
        <button type="button" onClick={() => scroll(-1)} className="absolute -left-4 top-[38%] hidden size-12 items-center justify-center rounded-full border border-line bg-ivory shadow-sm hover:border-wine-700 lg:flex" aria-label={`Scroll ${label} left`}><ChevronLeft className="size-5" aria-hidden /></button>
        <button type="button" onClick={() => scroll(1)} className="absolute -right-4 top-[38%] hidden size-12 items-center justify-center rounded-full border border-line bg-ivory shadow-sm hover:border-wine-700 lg:flex" aria-label={`Scroll ${label} right`}><ChevronRight className="size-5" aria-hidden /></button>
      </>}
    </div>
  )
}
