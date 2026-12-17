import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { usePrefs } from '@/lib/preferences'
import { useSettings } from '@/lib/queries'
import { whatsappLink } from '@/lib/format'
import { Header } from './Header'
import { Footer } from './Footer'
import { CartDrawer } from './CartDrawer'
import { PageLoader } from './PageLoader'

export function Layout() {
  const { t } = usePrefs()
  const { pathname } = useLocation()
  const { data: s } = useSettings()
  const wa = whatsappLink(s?.['store.whatsapp'] as string | null, `Hello! I'm browsing ${typeof window !== 'undefined' ? window.location.href : ''}`)

  // Move focus to the page heading region on navigation so screen-reader users know the page changed.
  useEffect(() => {
    window.scrollTo({ top: 0 })
    const main = document.getElementById('main')
    main?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only-focusable fixed left-4 top-4 z-[60] bg-wine-700 px-4 py-3 text-ivory">{t('skip')}</a>
      {import.meta.env.VITE_PREVIEW === '1' && (
        <p className="bg-ink px-4 py-1.5 text-center text-[0.72rem] text-ivory">Design preview with sample products — not the live shop. Checkout, sign-in and admin are disabled here.</p>
      )}
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 pb-[4.5rem] focus:outline-none md:pb-0">
        <Suspense fallback={<PageLoader />}><div key={pathname} className="page-enter"><Outlet /></div></Suspense>
      </main>
      <Footer />
      <CartDrawer />
      {wa && !pathname.startsWith('/checkout') && (
        <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp (opens WhatsApp)"
          className={`fixed bottom-8 right-8 z-30 hidden size-14 items-center justify-center rounded-full bg-[#1f7a4d] text-white shadow-lg transition-transform hover:scale-105 md:flex print:hidden`}>
          <MessageCircle className="size-6" aria-hidden />
        </a>
      )}
    </div>
  )
}
