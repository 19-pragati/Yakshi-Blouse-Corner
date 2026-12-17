import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import * as Accordion from '@radix-ui/react-accordion'
import { ChevronDown, Heart, MessageCircle, Share2, Truck, RotateCcw, Ruler, Check } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { PRODUCT_CARD_SELECT, sortedImages, useSettings } from '@/lib/queries'
import { useCart } from '@/lib/cart'
import { usePrefs } from '@/lib/preferences'
import { track } from '@/lib/analytics'
import { cn, discountPercent, formatINR, isValidPincode, whatsappLink } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Product, ShippingQuote, Variant } from '@/lib/types'
import { Gallery } from '@/components/shop/Gallery'
import { ProductGrid } from '@/components/shop/ProductCard'
import { Button } from '@/components/ui/button'
import { Badge, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc'

const RV_KEY = 'ybc.recentlyViewed'
const PADDING_LABEL = { padded: 'Padded', non_padded: 'Non-padded', optional: 'Padding optional (on request)' }

function useProduct(slug: string) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: async () => {
      const { data, error } = await supabase.from('products')
        .select('*, product_images(*), product_variants(*), categories(id, slug, name, name_hi), product_collections(collection_id)')
        .eq('slug', slug).eq('status', 'published').maybeSingle()
      if (error) throw error
      return data as Product | null
    },
  })
}

function PinCheck({ subtotal }: { subtotal: number }) {
  const [pin, setPin] = useState(() => localStorage.getItem('ybc.pin') ?? '')
  const [quote, setQuote] = useState<ShippingQuote | null>(null)
  const [busy, setBusy] = useState(false)
  async function check(e?: React.FormEvent) {
    e?.preventDefault()
    if (!isValidPincode(pin)) { setQuote({ valid: false, serviceable: false, message: 'Please enter a valid 6-digit PIN code.' }); return }
    setBusy(true)
    const { data, error } = await supabase.rpc('quote_shipping', { p_pincode: pin, p_state: null, p_subtotal_paise: subtotal })
    setBusy(false)
    if (error) { setQuote({ valid: true, serviceable: false, message: friendlyError(error) }); return }
    localStorage.setItem('ybc.pin', pin)
    setQuote(data as ShippingQuote)
  }
  return (
    <div className="border border-line p-4">
      <form onSubmit={check} className="flex items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          <span className="flex items-center gap-2"><Truck className="size-4 text-gold-ink" aria-hidden />Check delivery to your PIN code</span>
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="postal-code" placeholder="e.g. 700019"
            className="h-11 w-full min-w-0 border border-line bg-white/70 px-3 font-normal focus:border-wine-700" aria-describedby="pin-result" />
        </label>
        <Button type="submit" variant="secondary" size="sm" className="h-11" loading={busy}>Check</Button>
      </form>
      <div id="pin-result" aria-live="polite" className="text-sm">
        {quote && (quote.serviceable ? (
          <ul className="mt-3 flex flex-col gap-1">
            <li className="flex items-center gap-2 text-success"><Check className="size-4" aria-hidden />Delivers to {pin} in about {quote.eta_min_days}–{quote.eta_max_days} days after dispatch (estimate)</li>
            <li className="text-ink-muted">Shipping: {quote.shipping_paise ? formatINR(quote.shipping_paise) : 'Free'}{quote.free_above_paise && quote.shipping_paise ? ` · free above ${formatINR(quote.free_above_paise)}` : ''}</li>
            <li className="text-ink-muted">{quote.cod_available ? `Cash on Delivery available${quote.cod_fee_paise ? ` (+${formatINR(quote.cod_fee_paise)})` : ''}` : 'Cash on Delivery not available here — prepaid UPI only'}</li>
          </ul>
        ) : <p className="mt-3 text-danger">{quote.message}</p>)}
      </div>
    </div>
  )
}

export default function ProductPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const { t, pick } = usePrefs()
  const cart = useCart()
  const settings = useSettings()
  const q = useProduct(slug)
  const p = q.data
  const [variantId, setVariantId] = useState<string | null>(null)
  const [colour, setColour] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const [sizeError, setSizeError] = useState(false)

  const variants = useMemo(() => [...(p?.product_variants ?? [])].filter((v) => v.is_active).sort((a, b) => a.sort_order - b.sort_order), [p])
  const colours = useMemo(() => [...new Map(variants.filter((v) => v.colour_name).map((v) => [v.colour_name!, v])).values()], [variants])
  const sizeOptions = variants.filter((v) => !colour || v.colour_name === colour)
  const selected: Variant | undefined = variants.find((v) => v.id === variantId)
  const price = selected?.price_override_paise ?? p?.price_paise ?? 0
  const maxQty = Math.min(Number(settings.data?.['checkout.max_qty_per_item'] ?? 5), p?.is_made_to_order ? 5 : (selected?.stock_available ?? 5))
  const images = p ? sortedImages(p) : []

  useEffect(() => {
    if (!p) return
    track('product_view', { productId: p.id })
    try { localStorage.setItem(RV_KEY, JSON.stringify([p.id, ...JSON.parse(localStorage.getItem(RV_KEY) ?? '[]').filter((x: string) => x !== p.id)].slice(0, 12))) } catch { /* ignore */ }
    if (colours.length === 1) setColour(colours[0].colour_name)
    if (variants.length === 1) setVariantId(variants[0].id)
  }, [p?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const related = useQuery({
    queryKey: ['related', p?.id],
    enabled: Boolean(p),
    queryFn: async () => {
      let rq = supabase.from('products').select(PRODUCT_CARD_SELECT).eq('status', 'published').neq('id', p!.id).limit(4)
      if (p!.category_id) rq = rq.eq('category_id', p!.category_id)
      else if (p!.occasions.length) rq = rq.overlaps('occasions', p!.occasions)
      const { data } = await rq.order('published_at', { ascending: false })
      return (data ?? []) as unknown as Product[]
    },
  })

  const recentIds = useMemo(() => { try { return (JSON.parse(localStorage.getItem(RV_KEY) ?? '[]') as string[]).filter((x) => x !== p?.id).slice(0, 4) } catch { return [] } }, [p?.id])
  const recent = useQuery({
    queryKey: ['recent', recentIds.join()],
    enabled: recentIds.length > 0,
    queryFn: async () => { const { data } = await supabase.from('products').select(PRODUCT_CARD_SELECT).in('id', recentIds).eq('status', 'published'); return (data ?? []) as unknown as Product[] },
  })

  const site = (import.meta.env.VITE_SITE_URL as string | undefined) ?? ''
  useMeta({
    title: p ? (p.seo_title || p.name) : q.isLoading ? 'Loading' : 'Blouse not found',
    description: p ? (p.seo_description || p.description.slice(0, 160)) : undefined,
    image: images[0] ? catalogueUrl(images[0].storage_path) : undefined,
    path: `/product/${slug}`,
    jsonLd: p ? [{
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, sku: variants[0]?.sku,
      image: images.map((i) => catalogueUrl(i.storage_path)), brand: { '@type': 'Brand', name: 'Yakshi’s Blouse Corner' },
      material: p.fabric ?? undefined, color: p.colour_family ?? undefined,
      offers: { '@type': 'Offer', priceCurrency: 'INR', price: (p.price_paise / 100).toFixed(2), url: `${site}/product/${p.slug}`,
        availability: p.is_made_to_order ? 'https://schema.org/PreOrder' : variants.some((v) => v.stock_available > 0) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
    }, {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: `${site}/shop` },
        { '@type': 'ListItem', position: 3, name: p.name, item: `${site}/product/${p.slug}` },
      ],
    }] : undefined,
  })

  if (q.isLoading) return (
    <div className="container-page grid gap-10 py-10 md:grid-cols-2" aria-busy>
      <Skeleton className="aspect-[3/4] w-full" />
      <div className="flex flex-col gap-4"><Skeleton className="h-12 w-3/4" /><Skeleton className="h-6 w-1/4" /><Skeleton className="h-32 w-full" /><Skeleton className="h-14 w-full" /></div>
    </div>
  )
  if (q.isError) return <div className="container-page py-20"><ErrorState message={friendlyError(q.error)} onRetry={() => q.refetch()} /></div>
  if (!p) return (
    <div className="container-page py-20"><EmptyState title="This blouse isn’t available" action={<Button asChild><Link to="/shop">Browse the collection</Link></Button>}>
      <p>It may have sold out or been moved. Here are other designs you might love.</p></EmptyState></div>
  )

  const name = pick(p.name, p.name_hi)
  const off = discountPercent(price, p.compare_at_paise)
  const outOfStock = !p.is_made_to_order && variants.every((v) => v.stock_available <= 0)
  const selectedOut = selected && !p.is_made_to_order && selected.stock_available <= 0
  const wa = whatsappLink(settings.data?.['store.whatsapp'] as string | null, `Hello! I’d like to know more about “${p.name}” (${site}/product/${p.slug})${selected ? `, size ${selected.size}` : ''}.`)
  const loved = cart.wishlist.has(p.id)

  function addToBag(goCheckout = false) {
    if (!selected) { setSizeError(true); document.getElementById('size-picker')?.focus(); return }
    if (selectedOut) return
    cart.add({
      variantId: selected.id, productId: p!.id, slug: p!.slug, name: p!.name, size: selected.size, colour: selected.colour_name,
      image: images[0]?.storage_path ?? null, unitPricePaise: price, maxQuantity: Math.max(1, maxQty),
    }, qty)
    if (goCheckout) navigate('/checkout')
    else { toast.success(`${t('added')}: ${p!.name} (${selected.size})`, { action: { label: 'View bag', onClick: () => cart.setDrawerOpen(true) } }) }
  }

  async function share() {
    const url = `${window.location.origin}/product/${p!.slug}`
    try {
      if (navigator.share) await navigator.share({ title: p!.name, url })
      else { await navigator.clipboard.writeText(url); toast.success('Link copied') }
    } catch { /* user cancelled */ }
  }

  const details: [string, string | null | undefined][] = [
    ['Fabric', p.fabric], ['Neckline', p.neckline], ['Back design', p.back_design], ['Sleeve length', p.sleeve_length],
    ['Embroidery', p.embroidery], ['Closure', p.closure], ['Padding', p.padding ? PADDING_LABEL[p.padding] : null],
    ['Occasion', p.occasions.length ? p.occasions.map((o) => o[0].toUpperCase() + o.slice(1)).join(', ') : null], ['SKU', selected?.sku ?? variants[0]?.sku],
  ]

  return (
    <>
      <div className="container-page pb-28 pt-6 md:pb-10 md:pt-10">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink-muted">
          <ol className="flex flex-wrap gap-2">
            <li><Link to="/" className="hover:text-wine-700">Home</Link></li><li aria-hidden>/</li>
            <li><Link to="/shop" className="hover:text-wine-700">Shop</Link></li>
            {p.categories && <><li aria-hidden>/</li><li><Link to={`/shop?category=${p.categories.slug}`} className="hover:text-wine-700">{pick(p.categories.name, p.categories.name_hi)}</Link></li></>}
            <li aria-hidden>/</li><li aria-current="page" className="text-ink">{name}</li>
          </ol>
        </nav>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <Gallery images={images} name={p.name} />
          <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
            <div>
              <div className="mb-3 flex flex-wrap gap-2">
                {p.is_made_to_order && <Badge tone="gold">{t('madeToOrder')}{p.made_to_order_days ? ` · ${p.made_to_order_days} days` : ''}</Badge>}
                {p.is_bestseller && <Badge tone="gold">Bestseller</Badge>}
              </div>
              <h1 className="text-4xl leading-tight text-wine-900 md:text-5xl">{name}</h1>
              <p className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="text-2xl font-semibold tracking-tight text-ink">{formatINR(price)}</span>
                {off && <><span className="text-lg text-ink-muted line-through" aria-hidden>{formatINR(p.compare_at_paise)}</span><span className="sr-only">, was {formatINR(p.compare_at_paise)}</span><Badge tone="wine">{off}% off</Badge></>}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Inclusive of all taxes. Shipping calculated at checkout.</p>
            </div>

            {colours.length > 1 && (
              <fieldset>
                <legend className="mb-3 text-sm font-medium">{t('colour')}: <span className="font-normal text-ink-muted">{colour ?? 'Choose a colour'}</span></legend>
                <div className="flex flex-wrap gap-3">
                  {colours.map((c) => (
                    <label key={c.colour_name} className="cursor-pointer">
                      <input type="radio" name="colour" className="peer sr-only" checked={colour === c.colour_name} onChange={() => { setColour(c.colour_name); setVariantId(null) }} />
                      <span className="flex size-11 items-center justify-center rounded-full border-2 border-transparent ring-wine-700 ring-offset-2 ring-offset-ivory peer-checked:ring-2 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-wine-700">
                        <span className="size-9 rounded-full border border-ink/15" style={{ background: c.colour_hex ?? '#ccc' }} />
                      </span>
                      <span className="sr-only">{c.colour_name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {sizeOptions.length > 0 && (
              <fieldset id="size-picker" tabIndex={-1} aria-describedby={sizeError ? 'size-error' : undefined} className="focus:outline-none">
                <div className="mb-3 flex items-center justify-between">
                  <legend className="text-sm font-medium">{t('size')}{selected ? `: ${selected.size}` : ''}</legend>
                  <Link to="/page/size-guide" className="inline-flex items-center gap-1.5 text-sm text-wine-700 underline underline-offset-4"><Ruler className="size-4" aria-hidden />Size guide</Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizeOptions.map((v) => {
                    const out = !p.is_made_to_order && v.stock_available <= 0
                    return (
                      <label key={v.id} className={cn('relative cursor-pointer', out && 'cursor-not-allowed')}>
                        <input type="radio" name="size" className="peer sr-only" checked={variantId === v.id} disabled={out} onChange={() => { setVariantId(v.id); setSizeError(false); setQty(1) }} />
                        <span className={cn('flex h-12 min-w-14 items-center justify-center border px-4 text-sm transition peer-checked:border-wine-700 peer-checked:bg-wine-700 peer-checked:text-ivory peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-wine-700',
                          out ? 'border-line text-ink-muted line-through' : 'border-line hover:border-wine-700')}>{v.size}</span>
                        {out && <span className="sr-only"> — {t('outOfStock')}</span>}
                      </label>
                    )
                  })}
                </div>
                {sizeError && <p id="size-error" role="alert" className="mt-2 text-sm text-danger">Please choose a size first.</p>}
                <p className="mt-2 min-h-5 text-sm" aria-live="polite">
                  {selected && !p.is_made_to_order && selected.stock_available > 0 && selected.stock_available <= selected.low_stock_threshold && <span className="font-medium text-warning">{t('onlyLeft', { n: selected.stock_available })}</span>}
                </p>
              </fieldset>
            )}

            <div className="flex items-center gap-4">
              <span className="text-sm font-medium" id="qty-label">{t('quantity')}</span>
              <div className="inline-flex items-center border border-line" role="group" aria-labelledby="qty-label">
                <button type="button" className="flex size-11 items-center justify-center hover:bg-sand disabled:opacity-40" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Decrease quantity">−</button>
                <span className="min-w-10 text-center tabular-nums" aria-live="polite">{qty}</span>
                <button type="button" className="flex size-11 items-center justify-center hover:bg-sand disabled:opacity-40" onClick={() => setQty(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">+</button>
              </div>
            </div>

            <div className="hidden flex-col gap-3 md:flex">
              <div className="flex gap-3">
                <Button size="lg" className="flex-1" onClick={() => addToBag()} disabled={outOfStock || Boolean(selectedOut)}>{outOfStock ? t('outOfStock') : t('addToBag')}</Button>
                <Button size="icon" variant="secondary" className="size-14 rounded-[2px]" onClick={async () => { try { await cart.toggleWishlist(p.id) } catch (e) { toast.error(friendlyError(e)) } }}
                  aria-pressed={loved} aria-label={loved ? 'Remove from wishlist' : 'Save to wishlist'}><Heart className={cn('size-5', loved && 'fill-current')} aria-hidden /></Button>
              </div>
              {!outOfStock && <Button size="lg" variant="gold" onClick={() => addToBag(true)}>{t('buyNow')}</Button>}
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-wine-700 underline-offset-4 hover:underline"><MessageCircle className="size-4" aria-hidden />Ask about this blouse on WhatsApp</a>}
              <button type="button" onClick={share} className="inline-flex items-center gap-2 text-wine-700 underline-offset-4 hover:underline"><Share2 className="size-4" aria-hidden />Share</button>
            </div>

            <PinCheck subtotal={price * qty} />

            <p className="flex items-start gap-2 text-sm text-ink-muted"><RotateCcw className="mt-0.5 size-4 shrink-0 text-gold-ink" aria-hidden />
              {p.is_made_to_order ? 'Made-to-order pieces can’t be returned, but we’ll fix fitting issues. ' : p.returnable ? 'Eligible for exchange or return as per our policy. ' : 'This item is not eligible for return. '}
              <Link to="/page/return-policy" className="underline">Read the policy</Link>
            </p>

            <Accordion.Root type="multiple" defaultValue={['desc']} className="border-t border-line">
              {[
                { id: 'desc', title: 'Description', body: <p className="whitespace-pre-line leading-relaxed text-ink-muted">{p.description || 'Details coming soon.'}</p> },
                { id: 'details', title: 'Details & fabric', body: <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">{details.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-muted">{k}</dt><dd>{v}</dd></div>)}</dl> },
                ...(p.care_instructions ? [{ id: 'care', title: 'Care instructions', body: <p className="whitespace-pre-line text-sm leading-relaxed text-ink-muted">{p.care_instructions}</p> }] : []),
                { id: 'ship', title: 'Delivery & returns', body: <p className="text-sm leading-relaxed text-ink-muted">We deliver to serviceable PIN codes across India. Use the PIN-code checker above for charges and an estimated delivery window. See our <Link to="/page/shipping-policy" className="underline">shipping</Link> and <Link to="/page/return-policy" className="underline">returns</Link> policies.</p> },
              ].map((s) => (
                <Accordion.Item key={s.id} value={s.id} className="border-b border-line">
                  <Accordion.Header><Accordion.Trigger className="group flex w-full items-center justify-between py-4 text-left font-sans text-base font-medium">{s.title}<ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden /></Accordion.Trigger></Accordion.Header>
                  <Accordion.Content className="pb-5">{s.body}</Accordion.Content>
                </Accordion.Item>
              ))}
            </Accordion.Root>
          </div>
        </div>

        {(related.data?.length ?? 0) > 0 && (
          <section className="mt-24" aria-labelledby="related-h">
            <h2 id="related-h" className="mb-8 text-4xl text-wine-900">You may also love</h2>
            <ProductGrid products={related.data} />
          </section>
        )}
        {(recent.data?.length ?? 0) > 0 && (
          <section className="mt-20" aria-labelledby="recent-h2">
            <h2 id="recent-h2" className="mb-8 text-3xl text-wine-900">Recently viewed</h2>
            <ProductGrid products={recent.data} />
          </section>
        )}
      </div>

      {/* Sticky mobile purchase bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><p className="truncate text-sm">{name}</p><p className="font-semibold">{formatINR(price)}{selected ? ` · ${selected.size}` : ''}</p></div>
          <Button onClick={() => addToBag()} disabled={outOfStock || Boolean(selectedOut)}>{outOfStock ? t('outOfStock') : selected ? t('addToBag') : t('selectSize')}</Button>
        </div>
      </div>
    </>
  )
}
