import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowRight, Banknote, PackageCheck, Ruler, Sparkles, Truck } from 'lucide-react'
import { useBanners, useCollections, useProductRail, useSettings, useTestimonials } from '@/lib/queries'
import { usePrefs, useReducedMotion } from '@/lib/preferences'
import { catalogueUrl } from '@/lib/supabase'
import { useMeta } from '@/hooks/useMeta'
import { Button } from '@/components/ui/button'
import { MotifPattern, Ornament, SectionHeading } from '@/components/ui/misc'
import { ProductGrid } from '@/components/shop/ProductCard'
import { HeroArt } from '@/components/shop/HeroArt'
import type { Banner } from '@/lib/types'

const OCCASIONS = [
  { slug: 'bridal', name: 'Bridal', hi: 'ब्राइडल', note: 'Heirloom embroidery for the big day', tone: 'from-wine-800 to-wine-900' },
  { slug: 'festive', name: 'Festive', hi: 'त्योहार', note: 'Rich silks for Diwali, Durga Puja & Onam', tone: 'from-[#7a4a1f] to-[#4a2c10]' },
  { slug: 'party', name: 'Party Wear', hi: 'पार्टी', note: 'Statement backs and sequins', tone: 'from-[#2e3a4f] to-[#1b2331]' },
  { slug: 'everyday', name: 'Everyday', hi: 'रोज़ाना', note: 'Breathable cottons that fit beautifully', tone: 'from-[#4f5b3a] to-[#2f3722]' },
]

const COLOURS = [
  { slug: 'red', name: 'Red', hex: '#a3242f' }, { slug: 'maroon', name: 'Maroon', hex: '#5c1a22' }, { slug: 'pink', name: 'Pink', hex: '#e38fa5' },
  { slug: 'gold', name: 'Gold', hex: '#c5a059' }, { slug: 'green', name: 'Green', hex: '#2f6b3a' }, { slug: 'blue', name: 'Blue', hex: '#24427a' },
  { slug: 'black', name: 'Black', hex: '#1c1917' }, { slug: 'white', name: 'Ivory', hex: '#f5efe3' },
]
const FABRICS = ['Silk', 'Cotton', 'Velvet', 'Georgette', 'Brocade', 'Net', 'Organza', 'Linen']
const NECKLINES = ['Sweetheart', 'Boat neck', 'High neck', 'V neck', 'Square neck', 'Round neck', 'Halter', 'Collar']

function Hero() {
  const { pick, t } = usePrefs()
  const reduced = useReducedMotion()
  const { data: banners } = useBanners('hero')
  const slides = (banners ?? []).filter((b) => b.image_path)
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (slides.length < 2 || paused || reduced) return
    const id = setInterval(() => setI((n) => (n + 1) % slides.length), 7000)
    return () => clearInterval(id)
  }, [slides.length, paused, reduced])

  if (slides.length > 0) {
    const b: Banner = slides[i % slides.length]
    return (
      <section aria-roledescription="carousel" aria-label="Featured" className="relative isolate h-[78svh] min-h-[520px] overflow-hidden bg-wine-900 text-ivory on-dark"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <AnimatePresence mode="wait">
          <motion.div key={b.id} className="absolute inset-0" initial={reduced ? false : { opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`}>
            <img src={catalogueUrl(b.image_path)} alt={b.image_alt} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
            <div className="absolute inset-0 bg-gradient-to-r from-wine-900/85 via-wine-900/45 to-transparent" />
          </motion.div>
        </AnimatePresence>
        <div className="container-page relative flex h-full items-center">
          <div className="max-w-xl rise-in" key={b.id}>
            {b.eyebrow && <p className="eyebrow !text-gold">{b.eyebrow}</p>}
            <h1 className="mt-4 text-5xl font-medium leading-[1.02] md:text-7xl">{pick(b.title, b.title_hi)}</h1>
            {b.subtitle && <p className="mt-5 text-lg text-ivory/85">{pick(b.subtitle, b.subtitle_hi)}</p>}
            <Button asChild variant="light" size="lg" className="mt-8"><Link to={b.cta_href ?? '/shop'}>{b.cta_label ?? t('shopNow')}<ArrowRight className="size-4" aria-hidden /></Link></Button>
          </div>
        </div>
        {slides.length > 1 && (
          <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
            {slides.map((s, n) => (
              <button key={s.id} type="button" onClick={() => setI(n)} className="flex size-8 items-center justify-center" aria-label={`Show slide ${n + 1}`} aria-current={n === i}>
                <span className={`h-[3px] rounded-full transition-all ${n === i ? 'w-8 bg-gold' : 'w-4 bg-ivory/50'}`} />
              </button>
            ))}
          </div>
        )}
      </section>
    )
  }

  // Editorial fallback until the owner uploads hero photographs.
  return (
    <section className="relative isolate overflow-hidden bg-sand">
      <MotifPattern id="hero-motif" className="text-wine-700" opacity={0.05} />
      <div className="container-page relative grid items-center gap-10 py-14 md:grid-cols-[1.1fr_0.9fr] md:py-20 lg:py-24">
        <div className="rise-in">
          <p className="eyebrow">Designer blouse boutique · Pan-India delivery</p>
          <h1 className="mt-5 text-[3.2rem] font-medium leading-[0.98] text-wine-900 sm:text-6xl lg:text-[5.5rem]">
            The blouse <em className="font-normal text-wine-700">is</em><br />the statement.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-muted">
            Bridal, festive, party and everyday blouses — chosen for their fabric, finish and fit, and delivered to your door anywhere in India.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/shop">{t('shopNow')}<ArrowRight className="size-4" aria-hidden /></Link></Button>
            <Button asChild size="lg" variant="secondary"><Link to="/shop?occasion=bridal">Explore bridal</Link></Button>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[17rem] sm:max-w-sm md:max-w-md">
          <div className="decor absolute -inset-6 rounded-t-full border border-gold/40" aria-hidden />
          <HeroArt className="relative w-full drop-shadow-[0_30px_40px_rgba(63,23,28,0.35)]" />
        </div>
      </div>
    </section>
  )
}

function ServiceStrip() {
  const { t } = usePrefs()
  const items = [
    { icon: Truck, label: t('deliveryAcrossIndia') },
    { icon: Banknote, label: t('codAvailable') },
    { icon: PackageCheck, label: t('easyExchange') },
    { icon: Sparkles, label: t('handcrafted') },
  ]
  return (
    <section aria-label="Our promises" className="border-y border-line bg-ivory">
      <ul className="container-page grid grid-cols-2 gap-y-4 py-6 md:grid-cols-4">
        {items.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center justify-center gap-3 text-center text-sm font-medium text-ink"><Icon className="size-5 shrink-0 text-gold-ink" aria-hidden />{label}</li>
        ))}
      </ul>
    </section>
  )
}

function Rail({ title, eyebrow, kind, to }: { title: string; eyebrow: string; kind: 'new' | 'bestseller'; to: string }) {
  const { t } = usePrefs()
  const q = useProductRail(kind)
  if (!q.isLoading && (q.data?.length ?? 0) === 0) return kind === 'new' ? (
    <section className="container-page py-20 text-center" aria-labelledby="coming-h">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id="coming-h" className="mt-3 text-4xl text-wine-900 md:text-5xl">Our first collection is arriving soon</h2>
      <Ornament className="mx-auto mt-4" />
      <p className="mx-auto mt-4 max-w-xl text-ink-muted">New designs are being photographed right now. Join our letter below, or message us on WhatsApp to hear the moment they go live.</p>
    </section>
  ) : null
  return (
    <section className="container-page py-20" aria-labelledby={`rail-${kind}`}>
      <div className="mb-10 flex items-end justify-between gap-4">
        <div><p className="eyebrow">{eyebrow}</p><h2 id={`rail-${kind}`} className="mt-2 text-4xl text-wine-900 md:text-5xl">{title}</h2></div>
        <Link to={to} className="link-underline hidden shrink-0 text-sm font-medium uppercase tracking-[0.14em] text-wine-700 sm:inline">{t('viewAll')}</Link>
      </div>
      <ProductGrid products={q.data} loading={q.isLoading} skeletons={4} />
      <Link to={to} className="mt-8 block text-center text-sm font-medium uppercase tracking-[0.14em] text-wine-700 underline underline-offset-4 sm:hidden">{t('viewAll')}</Link>
    </section>
  )
}

function OccasionTiles() {
  const { pick } = usePrefs()
  return (
    <section className="container-page py-20" aria-labelledby="occ-h">
      <SectionHeading eyebrow="Shop by occasion" title="Dressed for every moment" id="occ-h" />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {OCCASIONS.map((o) => (
          <li key={o.slug}>
            <Link to={`/shop?occasion=${o.slug}`} className={`on-dark group relative flex aspect-[4/5] flex-col justify-end overflow-hidden bg-gradient-to-b ${o.tone} p-6 text-ivory`}>
              <MotifPattern id={`occ-${o.slug}`} className="text-gold transition-transform duration-[1.2s] ease-[var(--ease-silk)] group-hover:scale-110" opacity={0.12} />
              <span className="decor absolute inset-3 border border-gold/30 transition-[inset] duration-700 group-hover:inset-4" aria-hidden />
              <span className="relative font-display text-4xl">{pick(o.name, o.hi)}</span>
              <span className="relative mt-2 text-sm text-ivory/80">{o.note}</span>
              <span className="relative mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold">Explore <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Collections() {
  const { pick } = usePrefs()
  const { data } = useCollections()
  const featured = (data ?? []).filter((c) => c.is_featured).slice(0, 3)
  if (!featured.length) return null
  return (
    <section className="container-page py-20" aria-labelledby="col-h">
      <SectionHeading eyebrow="Collections" title="Curated edits" id="col-h" />
      <ul className="grid gap-6 md:grid-cols-3">
        {featured.map((c) => (
          <li key={c.id}>
            <Link to={`/collections/${c.slug}`} className="group block">
              <div className="aspect-[4/5] overflow-hidden bg-sand">
                {c.banner_path && <img src={catalogueUrl(c.banner_path)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-[1.2s] ease-[var(--ease-silk)] group-hover:scale-105" />}
              </div>
              <h3 className="mt-4 font-display text-3xl text-wine-900">{pick(c.name, c.name_hi)}</h3>
              {c.tagline && <p className="mt-1 text-ink-muted">{c.tagline}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ShopBy() {
  return (
    <section className="bg-sand py-20" aria-labelledby="shopby-h">
      <div className="container-page">
        <SectionHeading eyebrow="Find your blouse" title="Shop by colour, fabric & neckline" id="shopby-h" />
        <div className="grid gap-12 lg:grid-cols-3">
          <div>
            <h3 className="eyebrow mb-5 text-center lg:text-left">Colour</h3>
            <ul className="flex flex-wrap justify-center gap-4 lg:justify-start">
              {COLOURS.map((c) => (
                <li key={c.slug}>
                  <Link to={`/shop?colour=${c.slug}`} className="group flex w-16 flex-col items-center gap-2 text-sm">
                    <span className="size-14 rounded-full border border-ink/10 shadow-inner ring-offset-2 ring-offset-sand transition group-hover:ring-2 group-hover:ring-wine-700" style={{ background: c.hex }} aria-hidden />
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {[['Fabric', 'fabric', FABRICS], ['Neckline', 'neckline', NECKLINES]].map(([label, key, list]) => (
            <div key={label as string}>
              <h3 className="eyebrow mb-5 text-center lg:text-left">{label as string}</h3>
              <ul className="flex flex-wrap justify-center gap-2 lg:justify-start">
                {(list as string[]).map((v) => (
                  <li key={v}><Link to={`/shop?${key}=${encodeURIComponent(v.toLowerCase())}`} className="inline-flex h-11 items-center border border-line bg-ivory px-4 text-sm hover:border-wine-700 hover:text-wine-700">{v}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Story() {
  const { data: s } = useSettings()
  const title = s?.['home.story_title'] as string | undefined
  const body = s?.['home.story_body'] as string | undefined
  if (!title || !body) return null
  return (
    <section className="container-page grid items-center gap-12 py-24 md:grid-cols-2" aria-labelledby="story-h">
      <div className="relative mx-auto aspect-square w-full max-w-md">
        <div className="decor absolute inset-0 rotate-45 border border-gold/50" aria-hidden />
        <div className="decor absolute inset-8 rotate-45 border border-gold/30" aria-hidden />
        <div className="absolute inset-0 flex items-center justify-center text-center">
          <p className="font-display text-6xl italic text-wine-700">Yakshi&rsquo;s</p>
        </div>
      </div>
      <div>
        <p className="eyebrow">Our story</p>
        <h2 id="story-h" className="mt-3 text-4xl text-wine-900 md:text-5xl">{title}</h2>
        <Ornament className="mt-4" />
        <p className="mt-6 text-lg leading-relaxed text-ink-muted">{body}</p>
      </div>
    </section>
  )
}

function Testimonials() {
  const { data } = useTestimonials()
  if (!data?.length) return null // never show placeholder reviews
  return (
    <section className="on-dark relative overflow-hidden bg-wine-800 py-20 text-ivory" aria-labelledby="test-h">
      <MotifPattern id="test-motif" className="text-gold" opacity={0.07} />
      <div className="container-page relative">
        <p className="eyebrow text-center !text-gold">Kind words</p>
        <h2 id="test-h" className="mt-3 text-center text-4xl md:text-5xl">From our customers</h2>
        <ul className="mt-12 grid gap-8 md:grid-cols-3">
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

function SizeHelp() {
  return (
    <section className="container-page py-16" aria-labelledby="fit-h">
      <div className="relative grid items-center gap-8 overflow-hidden border border-line bg-blush-soft p-8 md:grid-cols-[auto_1fr_auto] md:p-12">
        <MotifPattern id="fit-motif" className="text-wine-700" opacity={0.05} />
        <Ruler className="relative size-12 text-wine-700" aria-hidden />
        <div className="relative">
          <h2 id="fit-h" className="text-3xl text-wine-900">Not sure about your size?</h2>
          <p className="mt-2 text-ink-muted">Our size guide shows exactly where to measure. Still unsure? Send us a WhatsApp message and we’ll help you choose.</p>
        </div>
        <Button asChild variant="secondary" className="relative"><Link to="/page/size-guide">Open size guide</Link></Button>
      </div>
    </section>
  )
}

export default function Home() {
  const { t } = usePrefs()
  useMeta({
    title: 'Yakshi’s Blouse Corner — Designer Indian Blouses, Delivered Across India',
    description: 'Designer bridal, festive, party-wear and everyday blouses. Cash on Delivery and home delivery across India.',
    path: '/',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ClothingStore', name: 'Yakshi’s Blouse Corner', url: (import.meta.env.VITE_SITE_URL as string) ?? undefined, areaServed: 'IN' },
  })
  return (
    <>
      <Hero />
      <ServiceStrip />
      <Rail title={t('newArrivals')} eyebrow="Just in" kind="new" to="/shop?sort=newest" />
      <OccasionTiles />
      <Collections />
      <Rail title={t('bestsellers')} eyebrow="Most loved" kind="bestseller" to="/shop?bestseller=1" />
      <ShopBy />
      <Story />
      <Testimonials />
      <SizeHelp />
    </>
  )
}
