import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Banknote, Camera, Images, MapPin, MessageCircle, Mic, Pause, Play, Ruler, ShieldCheck, Sparkles, Truck, Wand2 } from 'lucide-react'
import { PRODUCT_CARD_SELECT, useBanners, useProductRail, useSettings, useTestimonials } from '@/lib/queries'
import { useHomeMedia, type MediaSlot } from '@/lib/homeMedia'
import { usePrefs, useReducedMotion } from '@/lib/preferences'
import { catalogueUrl, supabase } from '@/lib/supabase'
import { openSearchEvent } from '@/lib/events'
import { cn, whatsappLink } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Product } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { MotifPattern, Ornament } from '@/components/ui/misc'
import { Reveal, RevealImage, TempPhotoLabel } from '@/components/ui/media'
import { ProductGrid, ProductRail } from '@/components/shop/ProductCard'
import { HeroArt } from '@/components/shop/HeroArt'

interface Slide { key: string; tab: string; eyebrow: string; cta: string; href: string; main: { src: string; alt: string }; detail?: { src: string; alt: string } }
const ease = [0.22, 1, 0.36, 1] as const

/* ---------------------------------- HERO ---------------------------------- */
function Hero() {
  const media = useHomeMedia()
  const reduced = useReducedMotion()
  const { data: banners } = useBanners('hero')
  const owned = (banners ?? []).filter((b) => b.image_path)
  // Owner-uploaded banners (Admin → Homepage banners) replace the temporary slides automatically.
  const slides: Slide[] = owned.length
    ? owned.map((b) => ({ key: b.id, tab: b.eyebrow || b.title, eyebrow: b.eyebrow || b.title, cta: b.cta_label || 'Shop now', href: b.cta_href || '/shop', main: { src: catalogueUrl(b.image_path)!, alt: b.image_alt } }))
    : [
      { key: 'bridal', tab: 'Bridal', eyebrow: 'The Bridal Edit', cta: 'Explore bridal', href: '/shop?occasion=bridal', main: media('hero_bridal'), detail: media('hero_bridal_detail') },
      { key: 'designer', tab: 'Designer backs', eyebrow: 'Statement backs', cta: 'Shop new designs', href: '/shop?sort=newest', main: media('hero_designer'), detail: media('hero_designer_detail') },
      { key: 'festive', tab: 'Festive', eyebrow: 'Festive Silks', cta: 'Explore festive', href: '/shop?occasion=festive', main: media('hero_festive'), detail: media('hero_festive_detail') },
    ]
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(!reduced)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (!playing || hold || slides.length < 2) return
    const id = setInterval(() => setI((n) => (n + 1) % slides.length), 6500)
    return () => clearInterval(id)
  }, [playing, hold, slides.length])
  const s = slides[i % slides.length]

  return (
    <section aria-roledescription="carousel" aria-label="Featured collections" className="relative overflow-hidden bg-sand"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusCapture={() => setHold(true)} onBlurCapture={() => setHold(false)}>
      <MotifPattern id="hero-motif" className="text-wine-700" opacity={0.045} />
      <div className="container-page relative grid items-center gap-5 pb-8 pt-4 md:grid-cols-[0.95fr_1.05fr] md:gap-10 md:py-10 lg:min-h-[min(72svh,620px)] lg:py-8">
        <div className="relative order-1 md:order-2 md:h-full md:min-h-[470px]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={s.key} className="relative h-[40svh] max-h-[400px] min-h-[260px] md:absolute md:inset-0 md:h-auto md:max-h-none"
              initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduced ? undefined : { opacity: 0 }} transition={{ duration: 0.9, ease }}
              aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}: ${s.tab}`}>
              <div className="absolute inset-y-0 right-0 w-full overflow-hidden md:w-[74%]">
                <motion.img src={s.main.src} alt={s.main.alt} className="h-full w-full object-cover object-[50%_28%]" fetchPriority="high"
                  initial={reduced ? false : { scale: 1.07 }} animate={{ scale: 1 }} transition={{ duration: 7, ease: 'linear' }} />
                <TempPhotoLabel src={s.main.src} className="bottom-3 left-auto right-3" />
              </div>
              {s.detail && (
                <motion.div className="absolute bottom-[7%] left-0 hidden w-[34%] overflow-hidden border-[6px] border-ivory shadow-[0_30px_50px_-25px_rgb(63_23_28/.6)] md:block"
                  initial={reduced ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.9, ease }}>
                  <img src={s.detail.src} alt={s.detail.alt} className="aspect-[3/4] w-full object-cover" />
                  <TempPhotoLabel src={s.detail.src} className="text-[0.5rem]" />
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
          <span className="decor pointer-events-none absolute -right-3 top-3 hidden h-[calc(100%-1.5rem)] w-[74%] border border-gold/50 md:block" aria-hidden />
        </div>

        <div className="relative order-2 md:order-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={s.key} className="eyebrow" initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>{s.eyebrow}</motion.p>
          </AnimatePresence>
          <h1 className="mt-2 text-[2.35rem] font-medium leading-[0.98] text-wine-900 sm:text-6xl lg:text-[5rem]">The blouse <em className="font-normal text-wine-700">is</em><br />the statement.</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-muted md:mt-6 md:text-lg">Bridal, festive, party and everyday blouses — chosen for their fabric, finish and fit, delivered anywhere in India.</p>
          <div className="mt-6 flex flex-wrap gap-3 md:mt-8">
            <Button asChild size="lg"><Link to={s.href}>{s.cta}<ArrowRight className="size-4" aria-hidden /></Link></Button>
            <Button asChild size="lg" variant="secondary"><Link to="/shop">Shop all</Link></Button>
          </div>
          {slides.length > 1 && (
            <div className="mt-7 flex items-center gap-3 md:mt-10">
              <div role="tablist" aria-label="Choose a collection" className="flex gap-1">
                {slides.map((sl, n) => (
                  <button key={sl.key} role="tab" type="button" aria-selected={n === i} onClick={() => setI(n)}
                    className={cn('flex min-h-11 flex-col justify-end gap-2 px-1.5 text-left text-[0.7rem] font-medium uppercase tracking-[0.14em] sm:text-xs', n === i ? 'text-wine-800' : 'text-ink-muted hover:text-ink')}>
                    {sl.tab}
                    <span className="block h-[2px] w-full min-w-12 overflow-hidden bg-line" aria-hidden>
                      <span key={`${i}-${playing}-${hold}`} className={cn('block h-full bg-wine-700', n === i ? (playing && !hold && !reduced ? 'animate-[heroBar_6.5s_linear_forwards]' : 'w-full') : 'w-0')} />
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setPlaying(!playing)} className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-full border border-line hover:border-wine-700 sm:ml-2" aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>
                {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------ TRUST STRIP ------------------------------ */
function TrustStrip() {
  const { t } = usePrefs()
  const items = [
    { icon: Truck, label: t('deliveryAcrossIndia'), sub: 'To serviceable PIN codes' },
    { icon: Banknote, label: t('codAvailable'), sub: 'Pay when it arrives' },
    { icon: ShieldCheck, label: 'Clear, secure checkout', sub: 'See the full total first' },
    { icon: Sparkles, label: t('handcrafted'), sub: 'Chosen for fabric & fit' },
  ]
  return (
    <section aria-label="Why shop with us" className="border-y border-line bg-ivory">
      <ul className="container-page grid grid-cols-2 gap-x-4 gap-y-5 py-5 md:grid-cols-4">
        {items.map(({ icon: Icon, label, sub }) => (
          <li key={label} className="flex items-center gap-3 md:justify-center">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/60 text-gold-ink"><Icon className="size-[18px]" aria-hidden /></span>
            <span><span className="block text-sm font-medium text-ink">{label}</span><span className="text-xs text-ink-muted">{sub}</span></span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* --------------------------- SHOP BY CATEGORY ---------------------------- */
function Categories() {
  const media = useHomeMedia()
  const { pick } = usePrefs()
  const tiles: { slot: MediaSlot; title: string; hi: string; note: string; href: string; cls: string }[] = [
    { slot: 'cat_bridal', title: 'Bridal', hi: 'ब्राइडल', note: 'Embroidered pieces for the big day', href: '/shop?occasion=bridal', cls: 'md:col-span-2 md:row-span-2' },
    { slot: 'cat_festive', title: 'Festive', hi: 'त्योहार', note: 'Rich silks for every celebration', href: '/shop?occasion=festive', cls: '' },
    { slot: 'cat_designer', title: 'Designer backs', hi: 'डिज़ाइनर', note: 'Tie-ups, keyholes & lattice', href: '/shop?sort=newest', cls: '' },
    { slot: 'cat_party', title: 'Party wear', hi: 'पार्टी', note: 'Sleek cuts, bold colour', href: '/shop?occasion=party', cls: '' },
    { slot: 'cat_everyday', title: 'Everyday', hi: 'रोज़ाना', note: 'Comfortable, beautifully fitted', href: '/shop?occasion=everyday', cls: '' },
  ]
  return (
    <section className="container-page py-16 md:py-24" aria-labelledby="cat-h">
      <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
        <div><p className="eyebrow">Shop by occasion</p><h2 id="cat-h" className="mt-2 text-4xl text-wine-900 md:text-5xl">Dressed for every moment</h2></div>
        <Link to="/shop" className="link-underline text-sm font-medium uppercase tracking-[0.14em] text-wine-700">Shop all blouses</Link>
      </Reveal>
      <ul className="no-scrollbar -mx-[clamp(1rem,4vw,3rem)] flex snap-x gap-3 overflow-x-auto px-[clamp(1rem,4vw,3rem)] md:mx-0 md:grid md:grid-cols-4 md:grid-rows-2 md:gap-4 md:overflow-visible md:px-0 lg:h-[640px]">
        {tiles.map((tile, n) => {
          const m = media(tile.slot)
          return (
            <Reveal as="li" key={tile.slot} delay={n * 0.06} className={cn('w-[62%] shrink-0 snap-start sm:w-[40%] md:w-auto', tile.cls)}>
              <Link to={tile.href} className="on-dark group relative flex aspect-[3/4] h-full flex-col justify-end overflow-hidden bg-wine-900 p-5 text-ivory md:aspect-auto md:min-h-[300px] md:p-6">
                <img src={m.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[50%_30%] transition-transform duration-[1.4s] ease-[var(--ease-silk)] group-hover:scale-[1.06]" />
                <span className="absolute inset-0 bg-gradient-to-t from-wine-900/85 via-wine-900/15 to-transparent" />
                <span className="decor absolute inset-3 border border-ivory/25 transition-[inset] duration-700 group-hover:inset-4" aria-hidden />
                <TempPhotoLabel src={m.src} className="bottom-auto left-auto right-3 top-3" />
                <span className={cn('relative font-display leading-none', n === 0 ? 'text-5xl md:text-6xl' : 'text-3xl md:text-4xl')}>{pick(tile.title, tile.hi)}</span>
                <span className="relative mt-2 max-w-[18rem] text-sm text-ivory/85">{tile.note}</span>
                <span className="relative mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold">Explore <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden /></span>
              </Link>
            </Reveal>
          )
        })}
      </ul>
    </section>
  )
}

/* ----------------------------- PRODUCT RAILS ----------------------------- */
function RailSection({ title, eyebrow, kind, to, tone = 'light' }: { title: string; eyebrow: string; kind: 'new' | 'bestseller'; to: string; tone?: 'light' | 'sand' }) {
  const { t } = usePrefs()
  const q = useProductRail(kind, undefined, 10)
  if (!q.isLoading && !q.data?.length) return null
  return (
    <section className={cn('py-14 md:py-20', tone === 'sand' && 'bg-sand')} aria-labelledby={`rail-${kind}`}>
      <div className="container-page">
        <Reveal className="mb-8 flex items-end justify-between gap-4">
          <div><p className="eyebrow">{eyebrow}</p><h2 id={`rail-${kind}`} className="mt-2 text-4xl text-wine-900 md:text-5xl">{title}</h2></div>
          <Link to={to} className="link-underline shrink-0 text-sm font-medium uppercase tracking-[0.14em] text-wine-700">{t('viewAll')}</Link>
        </Reveal>
        <ProductRail products={q.data} loading={q.isLoading} label={title} />
      </div>
    </section>
  )
}

function Trending() {
  const q = useQuery({
    queryKey: ['rail', 'trending'],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select(PRODUCT_CARD_SELECT).eq('status', 'published').order('view_count', { ascending: false }).limit(4)
      if (error) throw error
      return data as unknown as Product[]
    },
  })
  if (!q.isLoading && (q.data?.length ?? 0) < 4) return null
  return (
    <section className="container-page pb-14 pt-4 md:pb-20" aria-labelledby="trend-h">
      <Reveal className="mb-8 flex items-end justify-between gap-4">
        <div><p className="eyebrow">Most viewed right now</p><h2 id="trend-h" className="mt-2 text-4xl text-wine-900 md:text-5xl">Trending</h2></div>
        <Link to="/shop?sort=popular" className="link-underline shrink-0 text-sm font-medium uppercase tracking-[0.14em] text-wine-700">See all</Link>
      </Reveal>
      <ProductGrid products={q.data} loading={q.isLoading} skeletons={4} />
    </section>
  )
}

function EmptyCatalogue() {
  const q = useProductRail('new', undefined, 1)
  if (q.isLoading || q.data?.length) return null
  return (
    <section className="container-page py-14 text-center" aria-labelledby="soon-h">
      <p className="eyebrow">Just in</p>
      <h2 id="soon-h" className="mt-3 text-4xl text-wine-900">Our first collection is being photographed</h2>
      <Ornament className="mx-auto mt-4" />
      <p className="mx-auto mt-4 max-w-xl text-ink-muted">New designs appear here the moment they’re published. Join our letter at the bottom of the page to hear first.</p>
    </section>
  )
}

/* ---------------------------- BRIDAL FEATURE ----------------------------- */
function BridalFeature() {
  const media = useHomeMedia()
  const main = media('bridal_feature'); const detail = media('bridal_detail')
  return (
    <section className="on-dark relative overflow-hidden bg-wine-900 text-ivory" aria-labelledby="bridal-h">
      <MotifPattern id="bridal-motif" className="text-gold" opacity={0.06} />
      <div className="container-page relative grid items-center gap-10 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
        <div className="relative grid grid-cols-[1.4fr_1fr] items-end gap-4">
          <RevealImage src={main.src} alt={main.alt} className="aspect-[3/4]" />
          <div className="flex flex-col gap-4">
            <RevealImage src={detail.src} alt={detail.alt} className="aspect-[3/4]" />
            <p className="font-display text-xl italic text-gold">Every border, every motif — chosen with care.</p>
          </div>
        </div>
        <Reveal>
          <p className="eyebrow !text-gold">The Bridal Edit</p>
          <h2 id="bridal-h" className="mt-3 text-5xl leading-[1.02] md:text-6xl">For the most photographed day of your life.</h2>
          <p className="mt-6 max-w-md leading-relaxed text-ivory/80">Embroidered bridal blouses, ready to wear or stitched to your measurements. Shortlist online, then try them on at the boutique before the big day.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="light" size="lg"><Link to="/shop?occasion=bridal">Shop bridal blouses<ArrowRight className="size-4" aria-hidden /></Link></Button>
            <Button asChild size="lg" className="border border-ivory/40 bg-transparent shadow-none hover:bg-ivory/10"><Link to="/visit">Plan a boutique visit</Link></Button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------- UNIQUE FEATURES GRID -------------------------- */
function ShopYourWay() {
  const media = useHomeMedia()
  const { data: s } = useSettings()
  const photoOn = s?.['features.photo_search'] === true
  const ps = media('photo_search'); const vb = media('visit_boutique')
  return (
    <section className="container-page py-16 md:py-24" aria-labelledby="ways-h">
      <Reveal className="mb-10 max-w-2xl">
        <p className="eyebrow">Shop your way</p>
        <h2 id="ways-h" className="mt-2 text-4xl text-wine-900 md:text-5xl">Find the blouse you have in mind — even if you can’t name it</h2>
      </Reveal>
      <div className="grid gap-4 lg:grid-cols-12">
        <Reveal className="lg:col-span-7 lg:row-span-2">
          <div className="grid h-full overflow-hidden border border-line bg-blush-soft md:grid-cols-2">
            <div className="flex flex-col justify-center gap-4 p-7 md:p-10">
              <span className="flex size-12 items-center justify-center rounded-full bg-wine-700 text-ivory"><Camera className="size-5" aria-hidden /></span>
              <h3 className="text-3xl text-wine-900 md:text-4xl">Search by photo</h3>
              <p className="text-ink-muted">Saw a blouse at a wedding or on Instagram? Upload the picture and we’ll show designs in matching colours from our collection.</p>
              {photoOn ? <Button asChild className="self-start"><Link to="/photo-search">Try photo search<ArrowRight className="size-4" aria-hidden /></Link></Button>
                : <p className="text-sm font-medium text-gold-ink">Launching soon</p>}
            </div>
            <div className="relative min-h-[300px]">
              <img src={ps.src} alt={ps.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[50%_35%]" />
              <TempPhotoLabel src={ps.src} className="bottom-auto top-2" />
              <span className="decor absolute inset-x-[16%] bottom-[22%] top-[34%]" aria-hidden>
                {['left-0 top-0 border-l-[3px] border-t-[3px]', 'right-0 top-0 border-r-[3px] border-t-[3px]', 'bottom-0 left-0 border-b-[3px] border-l-[3px]', 'bottom-0 right-0 border-b-[3px] border-r-[3px]'].map((c) => <span key={c} className={cn('absolute size-7 border-ivory', c)} />)}
                <span className="absolute inset-x-0 top-1/2 h-px bg-gold/90 shadow-[0_0_12px_2px_rgba(197,160,89,.8)] animate-[scanLine_2.8s_ease-in-out_infinite_alternate]" />
              </span>
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.08} className="lg:col-span-5">
          <div className="flex h-full flex-col gap-3 border border-line bg-ivory p-7">
            <span className="flex size-12 items-center justify-center rounded-full border border-wine-700 text-wine-700"><Mic className="size-5" aria-hidden /></span>
            <h3 className="text-3xl text-wine-900">Just say it</h3>
            <p className="text-ink-muted">“Laal silk blouse 3000 se kam” — speak in Hindi or English, check the words, then search.</p>
            <Button variant="secondary" className="mt-auto self-start" onClick={() => openSearchEvent(true)}><Mic className="size-4" aria-hidden />Search by voice</Button>
          </div>
        </Reveal>
        <Reveal delay={0.14} className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
          <div className="flex flex-col gap-3 border border-dashed border-gold/70 bg-[#fbf5e8] p-7">
            <span className="flex size-12 items-center justify-center rounded-full border border-gold text-gold-ink"><Wand2 className="size-5" aria-hidden /></span>
            <h3 className="text-2xl text-wine-900">Virtual Try-On</h3>
            <p className="text-sm text-ink-muted">Preview a blouse on your own photo. We’re building it now.</p>
            <Link to="/try-on" className="mt-auto text-sm font-medium text-wine-700 underline underline-offset-4">Coming soon — learn more</Link>
          </div>
          <Link to="/visit" className="on-dark group relative flex min-h-[220px] flex-col justify-end overflow-hidden bg-wine-900 p-6 text-ivory">
            <img src={vb.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[50%_25%] transition-transform duration-[1.2s] group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-wine-900/90 to-wine-900/10" />
            <TempPhotoLabel src={vb.src} className="bottom-auto top-2" />
            <MapPin className="relative size-5 text-gold" aria-hidden />
            <span className="relative mt-2 font-display text-2xl">Visit the boutique & try</span>
            <span className="relative text-sm text-ivory/85">Shortlist online, try in person →</span>
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------ SHOP BY COLOUR ----------------------------- */
const COLOURS = [
  { slug: 'red', name: 'Red', hex: '#a3242f' }, { slug: 'maroon', name: 'Maroon', hex: '#5c1a22' }, { slug: 'pink', name: 'Pink', hex: '#d9718e' },
  { slug: 'gold', name: 'Gold', hex: '#c5a059' }, { slug: 'yellow', name: 'Yellow', hex: '#e0a91b' }, { slug: 'green', name: 'Green', hex: '#2f6b3a' },
  { slug: 'blue', name: 'Blue', hex: '#24427a' }, { slug: 'black', name: 'Black', hex: '#1c1917' }, { slug: 'white', name: 'Ivory', hex: '#f5efe3' },
]
function ShopByColour() {
  return (
    <section className="border-y border-line bg-ivory py-12 md:py-14" aria-labelledby="colour-h">
      <div className="container-page flex flex-col items-center gap-8 lg:flex-row lg:justify-between">
        <Reveal className="text-center lg:text-left"><p className="eyebrow">Shop by colour</p><h2 id="colour-h" className="mt-2 text-4xl text-wine-900">What’s your shade?</h2></Reveal>
        <ul className="no-scrollbar -mx-4 flex max-w-full gap-4 overflow-x-auto px-4 pb-2 sm:gap-5">
          {COLOURS.map((c) => (
            <li key={c.slug}><Link to={`/shop?colour=${c.slug}`} className="group flex w-16 flex-col items-center gap-2 text-sm">
              <span className="size-14 rounded-full border border-ink/10 shadow-inner ring-offset-2 ring-offset-ivory transition-transform duration-500 group-hover:-translate-y-1 group-hover:ring-2 group-hover:ring-wine-700" style={{ background: c.hex }} aria-hidden />
              {c.name}</Link></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ---------------------------- CUSTOM STITCHING ---------------------------- */
function CustomStitching() {
  const media = useHomeMedia()
  const { data: s } = useSettings()
  const m = media('custom_stitching')
  const wa = whatsappLink(s?.['store.whatsapp'] as string | null, 'Hello! I would like to discuss a custom-stitched blouse.')
  const steps = ['Share your idea or a reference photo', 'We confirm fabric, design, price and time', 'Send your measurements — we guide you', 'Stitched, checked and delivered or collected']
  return (
    <section className="bg-sand py-16 md:py-24" aria-labelledby="custom-h">
      <div className="container-page grid items-center gap-10 md:grid-cols-2 lg:gap-16">
        <Reveal className="order-2 md:order-1">
          <p className="eyebrow">Custom stitching</p>
          <h2 id="custom-h" className="mt-2 text-4xl text-wine-900 md:text-5xl">Made to your measurements</h2>
          <p className="mt-5 max-w-lg text-ink-muted">A neckline you loved, a back you saw in a film, fabric from your mother’s saree — tell us the design and we’ll stitch it to fit you.</p>
          <ol className="mt-7 flex flex-col gap-4">
            {steps.map((st, n) => <li key={st} className="flex items-center gap-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-wine-700 font-display text-lg text-wine-700">{n + 1}</span><span>{st}</span></li>)}
          </ol>
          <div className="mt-8 flex flex-wrap gap-3">
            {wa ? <Button asChild size="lg"><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" aria-hidden />Discuss on WhatsApp</a></Button>
              : <Button asChild size="lg"><Link to="/contact">Contact us</Link></Button>}
            <Button asChild variant="secondary" size="lg"><Link to="/page/size-guide"><Ruler className="size-4" aria-hidden />How to measure</Link></Button>
          </div>
        </Reveal>
        <div className="order-1 md:order-2">
          <RevealImage src={m.src} alt={m.alt} className="aspect-[4/5] max-h-[560px] w-full" />
        </div>
      </div>
    </section>
  )
}

/* -------------------------------- STORY ---------------------------------- */
function Story() {
  const { data: s } = useSettings()
  const title = s?.['home.story_title'] as string | undefined
  const body = s?.['home.story_body'] as string | undefined
  const ig = s?.['store.instagram'] as string | undefined
  const wa = whatsappLink(s?.['store.whatsapp'] as string | null, 'Hello Yakshi’s Blouse Corner!')
  if (!title || !body) return null
  return (
    <section className="container-page grid items-center gap-12 py-16 md:grid-cols-[0.8fr_1.2fr] md:py-24" aria-labelledby="story-h">
      <Reveal className="relative mx-auto w-full max-w-[16rem] md:max-w-sm"><HeroArt className="w-full drop-shadow-[0_30px_40px_rgba(63,23,28,0.3)]" /></Reveal>
      <Reveal>
        <p className="eyebrow">Our story</p>
        <h2 id="story-h" className="mt-3 text-4xl text-wine-900 md:text-5xl">{title}</h2>
        <Ornament className="mt-4" />
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">{body}</p>
        {(ig || wa) && (
          <div className="mt-8 flex flex-wrap gap-3">
            {ig && <Button asChild variant="secondary"><a href={ig} target="_blank" rel="noopener noreferrer"><Images className="size-4" aria-hidden />Follow on Instagram</a></Button>}
            {wa && <Button asChild variant="secondary"><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" aria-hidden />Chat on WhatsApp</a></Button>}
          </div>
        )}
      </Reveal>
    </section>
  )
}

function Testimonials() {
  const { data } = useTestimonials()
  if (!data?.length) return null // only genuine, consented testimonials — never placeholders
  return (
    <section className="on-dark relative overflow-hidden bg-wine-800 py-16 text-ivory md:py-20" aria-labelledby="test-h">
      <MotifPattern id="test-motif" className="text-gold" opacity={0.07} />
      <div className="container-page relative">
        <p className="eyebrow text-center !text-gold">Kind words</p>
        <h2 id="test-h" className="mt-3 text-center text-4xl md:text-5xl">From our customers</h2>
        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {data.map((tm) => (
            <li key={tm.id}><figure className="h-full border border-ivory/15 p-8">
              <blockquote className="font-display text-xl italic leading-relaxed">“{tm.quote}”</blockquote>
              <figcaption className="mt-5 text-sm text-gold">{tm.customer_name}{tm.city ? `, ${tm.city}` : ''}</figcaption>
            </figure></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function Home() {
  const { t } = usePrefs()
  useMeta({
    title: 'Yakshi’s Blouse Corner — Designer Indian Blouses, Delivered Across India',
    description: 'Designer bridal, festive, party-wear and everyday blouses. Custom stitching, boutique visits and Cash on Delivery across India.',
    path: '/',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ClothingStore', name: 'Yakshi’s Blouse Corner', url: (import.meta.env.VITE_SITE_URL as string) ?? undefined, areaServed: 'IN' },
  })
  return (
    <>
      <Hero />
      <TrustStrip />
      <EmptyCatalogue />
      <RailSection title={t('newArrivals')} eyebrow="Just in" kind="new" to="/shop?sort=newest" />
      <Categories />
      <Trending />
      <BridalFeature />
      <RailSection title={t('bestsellers')} eyebrow="Most loved" kind="bestseller" to="/shop?bestseller=1" tone="sand" />
      <ShopYourWay />
      <ShopByColour />
      <CustomStitching />
      <Story />
      <Testimonials />
    </>
  )
}
