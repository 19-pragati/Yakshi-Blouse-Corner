import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import type { Product } from '@/lib/types'
import { catalogueUrl, friendlyError } from '@/lib/supabase'
import { sortedImages, stockState } from '@/lib/queries'
import { cn, discountPercent, formatINR } from '@/lib/format'
import { useCart } from '@/lib/cart'
import { usePrefs, useReducedMotion } from '@/lib/preferences'
import { Badge, Skeleton } from '@/components/ui/misc'

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const { wishlist, toggleWishlist } = useCart()
  const { t, pick } = usePrefs()
  const reduced = useReducedMotion()
  const images = sortedImages(product)
  const front = images.find((i) => i.view === 'front') ?? images[0]
  const back = images.find((i) => i.view === 'back' && i.id !== front?.id) ?? images.find((i) => i.id !== front?.id)
  const off = discountPercent(product.price_paise, product.compare_at_paise)
  const stock = stockState(product)
  const loved = wishlist.has(product.id)
  const name = pick(product.name, product.name_hi)
  const swatches = Array.from(new Map((product.product_variants ?? []).filter((v) => v.colour_hex && v.is_active).map((v) => [v.colour_hex, v])).values()).slice(0, 5)

  async function onLove() {
    try {
      const now = await toggleWishlist(product.id)
      toast.success(now ? `${name} saved to your wishlist` : `Removed from your wishlist`)
    } catch (e) { toast.error(friendlyError(e)) }
  }

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[3/4] overflow-hidden bg-sand">
        <Link to={`/product/${product.slug}`} className="absolute inset-0" tabIndex={-1} aria-hidden>
          {front ? (
            <>
              <img src={catalogueUrl(front.storage_path)} alt="" width={600} height={800}
                loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'auto'}
                className={cn('absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-[var(--ease-silk)]', back && 'group-hover:opacity-0', !reduced && 'group-hover:scale-[1.03]')} />
              {back && <img src={catalogueUrl(back.storage_path)} alt="" loading="lazy" decoding="async" width={600} height={800}
                className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-[900ms] ease-[var(--ease-silk)] group-hover:opacity-100" />}
            </>
          ) : (
            <div className="flex h-full items-center justify-center font-display text-xl italic text-ink-muted">Photo coming soon</div>
          )}
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {off && <Badge tone="wine">{off}% off</Badge>}
          {stock === 'mto' && <Badge tone="gold">{t('madeToOrder')}</Badge>}
          {stock === 'out' && <Badge>{t('outOfStock')}</Badge>}
          {product.is_bestseller && stock !== 'out' && <Badge tone="gold">Bestseller</Badge>}
        </div>
        <motion.button type="button" onClick={onLove} whileTap={reduced ? undefined : { scale: 0.85 }}
          className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full bg-ivory/90 text-wine-700 shadow-sm backdrop-blur transition hover:bg-ivory"
          aria-pressed={loved} aria-label={loved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}>
          <motion.span key={String(loved)} initial={reduced ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }}>
            <Heart className={cn('size-5', loved && 'fill-wine-700')} aria-hidden />
          </motion.span>
        </motion.button>
      </div>
      <div className="flex flex-col gap-1 pt-4">
        <h3 className="font-display text-xl leading-snug text-ink">
          <Link to={`/product/${product.slug}`} className="after:absolute after:inset-0 after:content-[''] hover:text-wine-700 focus-visible:outline-none group-focus-within:[&]:underline">{name}</Link>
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
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <Skeleton className="aspect-[3/4] w-full" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  )
}

export function ProductGrid({ products, loading, skeletons = 8, className }: { products?: Product[]; loading?: boolean; skeletons?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4', className)} aria-busy={loading || undefined}>
      {loading ? Array.from({ length: skeletons }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  )
}
