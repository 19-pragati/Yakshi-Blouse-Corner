import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import * as NavigationMenu from '@radix-ui/react-navigation-menu'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Accessibility, Camera, ChevronDown, MessageCircle, Heart, Home as HomeIcon, Menu, Mic, Search, ShoppingBag, User } from 'lucide-react'
import { useCart } from '@/lib/cart'
import { usePrefs } from '@/lib/preferences'
import { useAuth } from '@/lib/auth'
import { useCategories, useCollections, useSettings } from '@/lib/queries'
import { useHomeMedia } from '@/lib/homeMedia'
import { cn, whatsappLink } from '@/lib/format'
import { Logo } from './Logo'
import { SearchOverlay } from './SearchOverlay'
import { AccessibilityPanel } from './AccessibilityPanel'
import { Sheet } from '@/components/ui/sheet'
import { TempPhotoLabel } from '@/components/ui/media'

/** Icon button that always has a visible tooltip and an accessible name. */
function IconAction({ label, onClick, to, badge, children }: { label: string; onClick?: () => void; to?: string; badge?: number; children: React.ReactNode }) {
  const cls = 'relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-sand hover:text-wine-700'
  const full = badge ? `${label}, ${badge} item${badge === 1 ? '' : 's'}` : label
  const inner = <>{children}{badge ? <span className="absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-wine-700 px-1 text-[0.65rem] font-bold leading-5 text-ivory" aria-hidden>{badge}</span> : null}</>
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{to ? <Link to={to} className={cls} aria-label={full}>{inner}</Link> : <button type="button" onClick={onClick} className={cls} aria-label={full}>{inner}</button>}</Tooltip.Trigger>
      <Tooltip.Portal><Tooltip.Content sideOffset={6} className="z-[70] rounded-[2px] bg-ink px-2.5 py-1.5 text-xs text-ivory shadow data-[state=delayed-open]:animate-[fadeIn_.15s_ease]">{label}<Tooltip.Arrow className="fill-ink" /></Tooltip.Content></Tooltip.Portal>
    </Tooltip.Root>
  )
}

const OCCASIONS = [['bridal', 'Bridal'], ['festive', 'Festive'], ['party', 'Party wear'], ['everyday', 'Everyday']] as const
const FABRICS = ['Silk', 'Cotton', 'Velvet', 'Brocade', 'Georgette']

const topLink = 'link-underline flex h-12 items-center text-[0.76rem] font-medium uppercase tracking-[0.16em] text-ink hover:text-wine-700 aria-[current=page]:text-wine-700'

/** Top-level nav link; marks itself current only when path AND query match (e.g. /shop?occasion=bridal). */
function TopLink({ to, children }: { to: string; children: React.ReactNode }) {
  const loc = useLocation()
  return <Link to={to} className={topLink} aria-current={loc.pathname + loc.search === to ? 'page' : undefined}>{children}</Link>
}

function MegaLink({ to, children }: { to: string; children: React.ReactNode }) {
  return <li><NavigationMenu.Link asChild><Link to={to} className="block py-1.5 text-[0.95rem] text-ink hover:text-wine-700">{children}</Link></NavigationMenu.Link></li>
}

export function Header() {
  const { t, lang, set } = usePrefs()
  const { count, setDrawerOpen, wishlist } = useCart()
  const { user, isStaff } = useAuth()
  const settings = useSettings()
  const categories = useCategories()
  const collections = useCollections()
  const media = useHomeMedia()
  const location = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)
  const [voiceStart, setVoiceStart] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [a11yOpen, setA11yOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => { setMenuOpen(false) }, [location.pathname, location.search])
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24)
    fn(); window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])
  useEffect(() => {
    const fn = (e: Event) => { setVoiceStart(Boolean((e as CustomEvent).detail?.voice)); setSearchOpen(true) }
    window.addEventListener('ybc:open-search', fn)
    return () => window.removeEventListener('ybc:open-search', fn)
  }, [])
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName) && !el?.isContentEditable) { e.preventDefault(); setVoiceStart(false); setSearchOpen(true) }
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])

  const openSearch = (voice = false) => { setVoiceStart(voice); setSearchOpen(true) }
  const announcement = settings.data?.['store.announcement'] as string | undefined
  const photoSearch = settings.data?.['features.photo_search'] === true
  const accountTo = isStaff ? '/admin' : '/account'
  const navCats = (categories.data ?? []).filter((c) => c.show_in_nav && !c.parent_id).slice(0, 6)
  const cols = collections.data ?? []
  const feature = media('hero_designer')
  const langSwitch = (
    <button type="button" onClick={() => set({ lang: lang === 'en' ? 'hi' : 'en' })} className="flex h-11 items-center rounded-full px-3 text-sm font-medium text-ink hover:bg-sand"
      aria-label={lang === 'en' ? 'हिन्दी — Switch the website to Hindi' : 'English — Switch the website to English'}>
      <span lang={lang === 'en' ? 'hi' : 'en'}>{lang === 'en' ? 'हिन्दी' : 'English'}</span>
    </button>
  )

  return (
    <Tooltip.Provider delayDuration={250}>
      {announcement && (
        <div className="on-dark bg-wine-800 text-ivory">
          <p className="container-page flex min-h-9 items-center justify-center py-2 text-center text-[0.7rem] tracking-[0.12em] sm:text-xs">{announcement}</p>
        </div>
      )}
      <header className={cn('sticky top-0 z-40 border-b bg-ivory transition-shadow duration-500', scrolled ? 'border-line shadow-[0_8px_30px_-22px_rgb(63_23_28/.55)]' : 'border-line/70')}>
        <div className={cn('container-page grid grid-cols-[1fr_auto_1fr] items-center gap-3 transition-[height] duration-500', scrolled ? 'h-16 lg:h-[4.5rem]' : 'h-[4.5rem] lg:h-20')}>
          <div className="flex items-center gap-1">
            <button type="button" className="-ml-2 flex size-11 items-center justify-center rounded-full hover:bg-sand lg:hidden" onClick={() => setMenuOpen(true)} aria-label={t('menu')} aria-expanded={menuOpen}><Menu className="size-6" aria-hidden /></button>
            <div className="hidden h-11 w-full max-w-[23rem] items-center rounded-full border border-line bg-white/70 pr-1 transition hover:border-wine-700 lg:flex">
              <button type="button" onClick={() => openSearch(false)} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-full pl-4 text-left text-sm text-ink-muted">
                <Search className="size-[18px] shrink-0 text-wine-700" aria-hidden /><span className="truncate">Search blouses, colours, fabrics…</span><span className="sr-only"> — open search</span>
              </button>
              <IconAction label={t('voiceSearch')} onClick={() => openSearch(true)}><Mic className="size-[18px]" aria-hidden /></IconAction>
              {photoSearch && <IconAction label="Search with a photo" to="/photo-search"><Camera className="size-[18px]" aria-hidden /></IconAction>}
            </div>
          </div>
          <Logo className="justify-self-center" />
          <div className="flex items-center justify-end">
            <span className="hidden lg:block">{langSwitch}</span>
            <span className="hidden lg:block"><IconAction label={t('accessibility')} onClick={() => setA11yOpen(true)}><Accessibility className="size-5" aria-hidden /></IconAction></span>
            <span className="lg:hidden"><IconAction label={t('search')} onClick={() => openSearch(false)}><Search className="size-5" aria-hidden /></IconAction></span>
            <span className="hidden sm:block"><IconAction label={t('wishlist')} to="/wishlist" badge={wishlist.size || undefined}><Heart className="size-5" aria-hidden /></IconAction></span>
            <span className="hidden sm:block"><IconAction label={user ? t('account') : t('signIn')} to={accountTo}><User className="size-5" aria-hidden /></IconAction></span>
            <IconAction label={t('bag')} onClick={() => setDrawerOpen(true)} badge={count || undefined}><ShoppingBag className="size-5" aria-hidden /></IconAction>
          </div>
        </div>

        <NavigationMenu.Root aria-label="Main" className="relative hidden border-t border-line/70 lg:block" delayDuration={120}>
          <NavigationMenu.List className="container-page flex items-center justify-center gap-7 xl:gap-10">
            <NavigationMenu.Item><TopLink to="/">Home</TopLink></NavigationMenu.Item>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger className={cn(topLink, 'group gap-1.5 data-[state=open]:text-wine-700')}>{t('shop')}<ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden /></NavigationMenu.Trigger>
              <NavigationMenu.Content className="border-b border-line bg-ivory shadow-[0_30px_50px_-30px_rgb(63_23_28/.45)]">
                <div className="container-page grid grid-cols-[1fr_1fr_1fr_1.4fr] gap-10 py-10">
                  <div><p className="eyebrow mb-3">Shop</p><ul>
                    <MegaLink to="/shop">All blouses</MegaLink><MegaLink to="/shop?sort=newest">{t('newArrivals')}</MegaLink><MegaLink to="/shop?bestseller=1">{t('bestsellers')}</MegaLink>
                    <MegaLink to="/shop?sort=popular">Trending</MegaLink><MegaLink to="/shop?type=readymade">Readymade</MegaLink><MegaLink to="/shop?type=mto">Made to order</MegaLink></ul></div>
                  <div><p className="eyebrow mb-3">Occasion</p><ul>{OCCASIONS.map(([v, l]) => <MegaLink key={v} to={`/shop?occasion=${v}`}>{l}</MegaLink>)}</ul></div>
                  <div><p className="eyebrow mb-3">{navCats.length ? 'Categories' : 'Fabric'}</p><ul>
                    {navCats.length ? navCats.map((c) => <MegaLink key={c.id} to={`/shop?category=${c.slug}`}>{c.name}</MegaLink>) : FABRICS.map((f) => <MegaLink key={f} to={`/shop?fabric=${f.toLowerCase()}`}>{f}</MegaLink>)}</ul></div>
                  <NavigationMenu.Link asChild>
                    <Link to="/shop?sort=newest" className="group/card relative block aspect-[16/10] overflow-hidden bg-sand">
                      <img src={feature.src} alt="" className="h-full w-full object-cover object-[50%_40%] transition-transform duration-[1.2s] ease-[var(--ease-silk)] group-hover/card:scale-105" />
                      <span className="absolute inset-0 bg-gradient-to-t from-wine-900/85 via-wine-900/10 to-transparent" />
                      <span className="absolute bottom-4 left-5 text-ivory"><span className="block font-display text-2xl">The latest designs</span><span className="text-xs uppercase tracking-[0.18em] text-gold">Shop new arrivals →</span></span>
                      <TempPhotoLabel src={feature.src} className="bottom-auto left-auto right-2 top-2" />
                    </Link>
                  </NavigationMenu.Link>
                </div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
            <NavigationMenu.Item><TopLink to="/shop?sort=newest">{t('newArrivals')}</TopLink></NavigationMenu.Item>
            <NavigationMenu.Item><TopLink to="/shop?occasion=bridal">{t('bridal')}</TopLink></NavigationMenu.Item>
            <NavigationMenu.Item><TopLink to="/shop?occasion=festive">{t('festive')}</TopLink></NavigationMenu.Item>
            <NavigationMenu.Item>
              {cols.length ? (<>
                <NavigationMenu.Trigger className={cn(topLink, 'group gap-1.5 data-[state=open]:text-wine-700')}>{t('collections')}<ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden /></NavigationMenu.Trigger>
                <NavigationMenu.Content className="border-b border-line bg-ivory shadow-[0_30px_50px_-30px_rgb(63_23_28/.45)]">
                  <ul className="container-page grid grid-cols-4 gap-x-10 py-8">{cols.slice(0, 11).map((c) => <MegaLink key={c.id} to={`/shop?collection=${c.slug}`}>{c.name}</MegaLink>)}<MegaLink to="/collections">All collections →</MegaLink></ul>
                </NavigationMenu.Content></>)
                : <TopLink to="/collections">{t('collections')}</TopLink>}
            </NavigationMenu.Item>
            <NavigationMenu.Item><TopLink to="/try-on">Virtual Try-On<span className="ml-1.5 rounded-[2px] bg-gold/25 px-1 py-px text-[0.6rem] tracking-[0.1em] text-gold-ink">Soon</span></TopLink></NavigationMenu.Item>
            <NavigationMenu.Item><TopLink to="/visit">{t('visit')}</TopLink></NavigationMenu.Item>
          </NavigationMenu.List>
          <div className="absolute inset-x-0 top-full"><NavigationMenu.Viewport className="relative w-full" /></div>
        </NavigationMenu.Root>
      </header>

      <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} startWithVoice={voiceStart} />
      <AccessibilityPanel open={a11yOpen} onOpenChange={setA11yOpen} />

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} side="left" title={t('menu')}>
        <nav aria-label="Mobile" className="flex flex-col p-6">
          <button type="button" onClick={() => { setMenuOpen(false); openSearch(false) }} className="mb-6 flex h-12 items-center gap-3 rounded-full border border-line px-4 text-left text-ink-muted">
            <Search className="size-5 text-wine-700" aria-hidden />Search blouses…
          </button>
          <ul className="flex flex-col divide-y divide-line">
            {[['/', 'Home'], ['/shop', 'Shop all'], ['/shop?sort=newest', t('newArrivals')], ['/shop?occasion=bridal', t('bridal')], ['/shop?occasion=festive', t('festive')], ['/collections', t('collections')], ['/visit', t('visit')], ['/try-on', 'Virtual Try-On · soon']].map(([to, label]) => (
              <li key={to}><Link to={to} className="block py-3.5 font-display text-[1.6rem] text-ink hover:text-wine-700">{label}</Link></li>
            ))}
          </ul>
          <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <button type="button" onClick={() => { setMenuOpen(false); openSearch(true) }} className="flex h-12 items-center justify-center gap-2 border border-line"><Mic className="size-4" aria-hidden />Voice search</button>
            {photoSearch && <Link to="/photo-search" className="flex h-12 items-center justify-center gap-2 border border-line"><Camera className="size-4" aria-hidden />Photo search</Link>}
            <Link to="/track" className="flex h-12 items-center justify-center border border-line">{t('trackOrder')}</Link>
            <button type="button" onClick={() => { setMenuOpen(false); setA11yOpen(true) }} className="flex h-12 items-center justify-center gap-2 border border-line"><Accessibility className="size-4" aria-hidden />{t('accessibility')}</button>
            {whatsappLink(settings.data?.['store.whatsapp'] as string | null, 'Hello Yakshi’s Blouse Corner!') && (
              <a href={whatsappLink(settings.data?.['store.whatsapp'] as string | null, 'Hello Yakshi’s Blouse Corner!')!} target="_blank" rel="noopener noreferrer" className="col-span-2 flex h-12 items-center justify-center gap-2 bg-[#1f7a4d] text-white"><MessageCircle className="size-4" aria-hidden />Chat on WhatsApp</a>
            )}
            <div className="col-span-2 flex h-12 items-center justify-center border border-line">{langSwitch}</div>
          </div>
        </nav>
      </Sheet>

      {/* Mobile bottom navigation — hidden where a sticky purchase bar or checkout needs the space */}
      {!/^\/(product|checkout|order)/.test(location.pathname) && (
        <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden">
          <ul className="grid grid-cols-5">
            {[
              { label: 'Home', icon: HomeIcon, to: '/', active: location.pathname === '/' },
              { label: t('search'), icon: Search, onClick: () => openSearch(false), active: searchOpen },
              { label: t('wishlist'), icon: Heart, to: '/wishlist', badge: wishlist.size, active: location.pathname === '/wishlist' },
              { label: t('bag'), icon: ShoppingBag, onClick: () => setDrawerOpen(true), badge: count },
              { label: user ? t('account') : t('signIn'), icon: User, to: accountTo, active: location.pathname.startsWith('/account') },
            ].map((item) => {
              const body = (<>
                <span className="relative"><item.icon className="size-[22px]" aria-hidden />{item.badge ? <span className="absolute -right-2.5 -top-1.5 flex min-w-4 items-center justify-center rounded-full bg-wine-700 px-1 text-[0.6rem] font-bold leading-4 text-ivory" aria-hidden>{item.badge}</span> : null}</span>
                <span className="text-[0.68rem] font-medium">{item.label}{item.badge ? <span className="sr-only">, {item.badge} items</span> : null}</span></>)
              const cls = cn('flex h-[3.75rem] w-full flex-col items-center justify-center gap-1', item.active ? 'text-wine-700' : 'text-ink')
              return <li key={item.label}>{item.to ? <Link to={item.to} className={cls} aria-current={item.active ? 'page' : undefined}>{body}</Link> : <button type="button" onClick={item.onClick} className={cls}>{body}</button>}</li>
            })}
          </ul>
        </nav>
      )}
    </Tooltip.Provider>
  )
}
