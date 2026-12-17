import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera as Instagram, MapPin, MessageCircle, Phone, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, friendlyError } from '@/lib/supabase'
import { usePrefs } from '@/lib/preferences'
import { useSettings } from '@/lib/queries'
import { whatsappLink } from '@/lib/format'
import { Logo } from './Logo'
import { MotifPattern } from '@/components/ui/misc'

const CONSENT = 'I agree to receive occasional emails about new collections and offers from Yakshi’s Blouse Corner. I can unsubscribe at any time.'

export function Footer() {
  const { t } = usePrefs()
  const { data: s } = useSettings()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const wa = whatsappLink(s?.['store.whatsapp'] as string | null, 'Hello Yakshi’s Blouse Corner, I have a question.')

  async function subscribe(e: React.FormEvent) {
    e.preventDefault()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast.error('Please enter a valid email address, like name@example.com'); return }
    setBusy(true)
    const { error } = await supabase.from('newsletter_subscribers').insert({ email: email.trim().toLowerCase(), consent_text: CONSENT, source: 'footer' })
    setBusy(false)
    if (error && !/duplicate/i.test(error.message)) { toast.error(friendlyError(error)); return }
    setEmail('')
    toast.success('Thank you! You’re on our list.')
  }

  return (
    <footer className="on-dark relative mt-24 overflow-hidden bg-wine-900 text-ivory/90">
      <MotifPattern id="footer-motif" className="text-gold" opacity={0.06} />
      <div className="container-page relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr]">
        <div className="flex flex-col gap-5">
          <Logo light />
          <p className="max-w-xs text-sm leading-relaxed text-ivory/75">{(s?.['store.tagline'] as string) ?? 'Designer blouses, crafted to be remembered.'}</p>
          <ul className="flex flex-col gap-2.5 text-sm">
            {s?.['store.address'] && <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden /><span>{s['store.address'] as string}</span></li>}
            {s?.['store.phone'] && <li><a className="flex gap-2 hover:text-white" href={`tel:${s['store.phone']}`}><Phone className="size-4 text-gold" aria-hidden />{s['store.phone'] as string}</a></li>}
            {s?.['store.email'] && <li><a className="flex gap-2 hover:text-white" href={`mailto:${s['store.email']}`}><Mail className="size-4 text-gold" aria-hidden />{s['store.email'] as string}</a></li>}
          </ul>
          <div className="flex gap-2">
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex size-11 items-center justify-center rounded-full border border-ivory/25 hover:border-gold hover:text-gold" aria-label="Chat with us on WhatsApp (opens WhatsApp)"><MessageCircle className="size-5" aria-hidden /></a>}
            {s?.['store.instagram'] && <a href={s['store.instagram'] as string} target="_blank" rel="noopener noreferrer" className="flex size-11 items-center justify-center rounded-full border border-ivory/25 hover:border-gold hover:text-gold" aria-label="Follow us on Instagram (opens Instagram)"><Instagram className="size-5" aria-hidden /></a>}
          </div>
        </div>
        <nav aria-labelledby="f-shop">
          <h2 id="f-shop" className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold">{t('shop')}</h2>
          <ul className="flex flex-col gap-2.5 text-sm">
            <li><Link className="link-underline" to="/shop?sort=newest">{t('newArrivals')}</Link></li>
            <li><Link className="link-underline" to="/shop?occasion=bridal">{t('bridal')}</Link></li>
            <li><Link className="link-underline" to="/shop?occasion=festive">{t('festive')}</Link></li>
            <li><Link className="link-underline" to="/collections">{t('collections')}</Link></li>
            {s?.['features.photo_search'] === true && <li><Link className="link-underline" to="/photo-search">Search by photo</Link></li>}
            <li><Link className="link-underline" to="/visit">Visit boutique &amp; try</Link></li>
            {s?.['features.custom_stitching'] === true && <li><Link className="link-underline" to="/custom-stitching">{t('custom')}</Link></li>}
          </ul>
        </nav>
        <nav aria-labelledby="f-help">
          <h2 id="f-help" className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.2em] text-gold">Help</h2>
          <ul className="flex flex-col gap-2.5 text-sm">
            <li><Link className="link-underline" to="/track">{t('trackOrder')}</Link></li>
            <li><Link className="link-underline" to="/page/shipping-policy">Shipping</Link></li>
            <li><Link className="link-underline" to="/page/return-policy">Returns &amp; exchanges</Link></li>
            <li><Link className="link-underline" to="/page/size-guide">Size guide</Link></li>
            <li><Link className="link-underline" to="/faq">{t('faqs')}</Link></li>
            <li><Link className="link-underline" to="/contact">{t('contact')}</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className="mb-2 font-display text-2xl text-ivory">{t('newsletter')}</h2>
          <p className="mb-4 text-sm text-ivory/75">{t('newsletterHint')}</p>
          <form onSubmit={subscribe} className="flex flex-col gap-3" noValidate>
            <label htmlFor="nl-email" className="sr-only">Email address</label>
            <div className="flex">
              <input id="nl-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email"
                className="h-12 min-w-0 flex-1 border border-ivory/30 bg-transparent px-4 text-ivory placeholder:text-ivory/55 focus:border-gold focus:outline-none" aria-describedby="nl-consent" />
              <button type="submit" disabled={busy} className="h-12 shrink-0 bg-gold px-5 text-sm font-semibold uppercase tracking-wider text-wine-900 hover:bg-[#d4b475] disabled:opacity-60">{t('subscribe')}</button>
            </div>
            <p id="nl-consent" className="text-xs leading-relaxed text-ivory/60">By subscribing you agree to receive occasional emails. Unsubscribe anytime. See our <Link to="/page/privacy-policy" className="underline">privacy policy</Link>.</p>
          </form>
        </div>
      </div>
      <div className="relative border-t border-ivory/10">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-ivory/60 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Yakshi’s Blouse Corner. All rights reserved.{s?.['store.gstin'] ? ` GSTIN: ${s['store.gstin']}` : ''}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li><Link className="hover:text-ivory" to="/page/privacy-policy">Privacy</Link></li>
            <li><Link className="hover:text-ivory" to="/page/terms">Terms</Link></li>
            <li><Link className="hover:text-ivory" to="/page/refund-policy">Refunds</Link></li>
            <li><Link className="hover:text-ivory" to="/page/grievance">Grievance officer</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
