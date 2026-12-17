import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Accessibility, Heart, Menu, Mic, Search, ShoppingBag, User } from 'lucide-react'
import { useCart } from '@/lib/cart'
import { usePrefs } from '@/lib/preferences'
import { useAuth } from '@/lib/auth'
import { useCategories, useSettings } from '@/lib/queries'
import { cn } from '@/lib/format'
import { Logo } from './Logo'
import { SearchOverlay } from './SearchOverlay'
import { AccessibilityPanel } from './AccessibilityPanel'
import { Sheet } from '@/components/ui/sheet'

function IconButton({ label, onClick, children, badge, to }: { label: string; onClick?: () => void; children: React.ReactNode; badge?: number; to?: string }) {
  const cls = 'relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-sand hover:text-wine-700'
  const inner = (<>{children}{badge ? <span className="absolute right-0.5 top-0.5 flex min-w-5 items-center justify-center rounded-full bg-wine-700 px-1 text-[0.65rem] font-bold leading-5 text-ivory" aria-hidden>{badge}</span> : null}</>)
  const fullLabel = badge ? `${label}, ${badge} item${badge === 1 ? '' : 's'}` : label
  return to ? <Link to={to} className={cls} aria-label={fullLabel}>{inner}</Link> : <button type="button" className={cls} onClick={onClick} aria-label={fullLabel}>{inner}</button>
}

export function Header() {
  const { t } = usePrefs()
  const { count, setDrawerOpen, wishlist } = useCart()
  const { user, isStaff } = useAuth()
  const settings = useSettings()
  const categories = useCategories()
  const location = useLocation()
  const [searchOpen, setSearchOpen] = useState(false)
  const [voiceStart, setVoiceStart] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [a11yOpen, setA11yOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => { setMenuOpen(false) }, [location.pathname])
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8)
    fn(); window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])
  // "/" opens search (power-user shortcut), ignored while typing in a field
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !(e.target as HTMLElement)?.isContentEditable) { e.preventDefault(); setVoiceStart(false); setSearchOpen(true) }
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])

  const announcement = settings.data?.['store.announcement']
  const navCats = (categories.data ?? []).filter((c) => c.show_in_nav && !c.parent_id).slice(0, 5)
  const links = [
    { to: '/shop', label: t('shop') },
    { to: '/collections', label: t('collections') },
    ...navCats.map((c) => ({ to: `/shop?category=${c.slug}`, label: c.name })),
    ...(settings.data?.['features.custom_stitching'] !== false ? [{ to: '/custom-stitching', label: t('custom') }] : []),
    ...(settings.data?.['features.appointments'] !== false ? [{ to: '/visit', label: t('visit') }] : []),
  ]

  return (
    <>
      {announcement && (
        <div className="on-dark bg-wine-800 text-ivory">
          <p className="container-page flex min-h-9 items-center justify-center py-2 text-center text-[0.7rem] tracking-[0.12em] sm:text-xs">{announcement}</p>
        </div>
      )}
      <header className={cn('sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-500',
        scrolled ? 'border-line bg-ivory/95 shadow-[0_6px_24px_-18px_rgb(63_23_28/.5)] backdrop-blur' : 'border-transparent bg-ivory')}>
        <div className="container-page flex h-[4.75rem] items-center gap-2 md:h-24">
          <button type="button" className="-ml-2 flex size-11 items-center justify-center rounded-full hover:bg-sand lg:hidden" onClick={() => setMenuOpen(true)} aria-label={t('menu')} aria-expanded={menuOpen}>
            <Menu className="size-6" aria-hidden />
          </button>
          <Logo className="mr-auto lg:mr-10" />
          <nav aria-label="Main" className="hidden flex-1 lg:block">
            <ul className="flex items-center gap-7">
              {links.map((l) => (
                <li key={l.to}><NavLink to={l.to} className={({ isActive }) => cn('link-underline py-2 text-[0.82rem] font-medium uppercase tracking-[0.14em]', isActive && l.to !== '/shop' ? 'text-wine-700' : 'text-ink hover:text-wine-700')}>{l.label}</NavLink></li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center">
            <IconButton label={t('search')} onClick={() => { setVoiceStart(false); setSearchOpen(true) }}><Search className="size-5" aria-hidden /></IconButton>
            <span className="hidden sm:block"><IconButton label={t('voiceSearch')} onClick={() => { setVoiceStart(true); setSearchOpen(true) }}><Mic className="size-5" aria-hidden /></IconButton></span>
            <span className="hidden md:block"><IconButton label={t('accessibility')} onClick={() => setA11yOpen(true)}><Accessibility className="size-5" aria-hidden /></IconButton></span>
            <span className="hidden sm:block"><IconButton label={t('wishlist')} to="/wishlist" badge={wishlist.size || undefined}><Heart className="size-5" aria-hidden /></IconButton></span>
            <span className="hidden sm:block"><IconButton label={user ? t('account') : t('signIn')} to={isStaff ? '/admin' : '/account'}><User className="size-5" aria-hidden /></IconButton></span>
            <IconButton label={t('bag')} onClick={() => setDrawerOpen(true)} badge={count || undefined}><ShoppingBag className="size-5" aria-hidden /></IconButton>
          </div>
        </div>
      </header>

      <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} startWithVoice={voiceStart} />
      <AccessibilityPanel open={a11yOpen} onOpenChange={setA11yOpen} />
      <Sheet open={menuOpen} onOpenChange={setMenuOpen} side="left" title={t('menu')}>
        <nav aria-label="Mobile" className="flex flex-col p-6">
          <ul className="flex flex-col divide-y divide-line">
            {links.map((l) => <li key={l.to}><Link to={l.to} className="block py-4 font-display text-2xl text-ink hover:text-wine-700">{l.label}</Link></li>)}
          </ul>
          <div className="mt-8 grid grid-cols-2 gap-3 text-sm">
            <Link to="/wishlist" className="flex h-12 items-center justify-center gap-2 border border-line"><Heart className="size-4" aria-hidden />{t('wishlist')}</Link>
            <Link to={isStaff ? '/admin' : '/account'} className="flex h-12 items-center justify-center gap-2 border border-line"><User className="size-4" aria-hidden />{user ? t('account') : t('signIn')}</Link>
            <Link to="/track" className="flex h-12 items-center justify-center border border-line">{t('trackOrder')}</Link>
            <button type="button" onClick={() => { setMenuOpen(false); setA11yOpen(true) }} className="flex h-12 items-center justify-center gap-2 border border-line"><Accessibility className="size-4" aria-hidden />{t('accessibility')}</button>
          </div>
        </nav>
      </Sheet>
    </>
  )
}
