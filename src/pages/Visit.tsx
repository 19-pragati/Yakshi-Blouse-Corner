import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarHeart, Clock, MapPin, MessageCircle, Phone, Wand2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useSettings } from '@/lib/queries'
import { useHomeMedia } from '@/lib/homeMedia'
import { useCart } from '@/lib/cart'
import { whatsappLink } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import { Button } from '@/components/ui/button'
import { Checkbox, SelectField, TextAreaField, TextField } from '@/components/ui/field'
import { RevealImage, Reveal } from '@/components/ui/media'
import { Ornament } from '@/components/ui/misc'

type Hours = { day: string; open: string; close: string; closed?: boolean }[]
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Visit Boutique & Try: plan a visit and send the request on WhatsApp (the boutique confirms the time). */
export default function Visit() {
  useMeta({ title: 'Visit the boutique & try', description: 'Shortlist blouses online and try them on at Yakshi’s Blouse Corner.' })
  const { data: s } = useSettings()
  const media = useHomeMedia()
  const { wishlist } = useCart()
  const hours = (s?.['store.hours'] as Hours | undefined) ?? []
  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState({ name: '', date: '', slot: 'Morning', people: '1', note: '' })
  const [picked, setPicked] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const ids = [...wishlist]
  const shortlist = useQuery({
    queryKey: ['visit-shortlist', ids.join()],
    enabled: ids.length > 0,
    queryFn: async () => { const { data } = await supabase.from('products').select('id, name, slug').in('id', ids).eq('status', 'published'); return data ?? [] },
  })

  const dayInfo = useMemo(() => {
    if (!form.date || !hours.length) return null
    const name = DAY_NAMES[new Date(form.date + 'T12:00:00').getDay()]
    return hours.find((h) => h.day === name) ?? null
  }, [form.date, hours])

  const waNumber = s?.['store.whatsapp'] as string | null
  function send(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (form.name.trim().length < 2) { setError('Please tell us your name.'); return }
    if (!form.date) { setError('Please choose a date for your visit.'); return }
    if (dayInfo?.closed) { setError(`The boutique is closed on ${dayInfo.day}s. Please choose another day.`); return }
    const items = (shortlist.data ?? []).filter((p) => picked.includes(p.id))
    const msg = [
      'Hello Yakshi’s Blouse Corner! I’d like to visit the boutique to try some blouses.',
      `Name: ${form.name.trim()}`,
      `Preferred date: ${new Date(form.date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} (${form.slot.toLowerCase()})`,
      `Visitors: ${form.people}`,
      ...(items.length ? ['Blouses I’d like to try:', ...items.map((p) => `• ${p.name} — ${window.location.origin}/product/${p.slug}`)] : []),
      ...(form.note.trim() ? [`Note: ${form.note.trim()}`] : []),
      'Please confirm a time. Thank you!',
    ].join('\n')
    const link = whatsappLink(waNumber, msg)
    if (link) window.open(link, '_blank', 'noopener,noreferrer')
  }
  const img = media('visit_boutique')

  return (
    <div>
      <section className="bg-sand">
        <div className="container-page grid grid-cols-1 items-center gap-8 py-10 md:grid-cols-[1.1fr_0.9fr] md:py-16">
          <Reveal>
            <p className="eyebrow">Visit Boutique &amp; Try</p>
            <h1 className="mt-2 text-4xl text-wine-900 md:text-6xl">Shortlist online. Try it on in person.</h1>
            <p className="mt-5 max-w-lg text-ink-muted">Save the blouses you like to your wishlist, choose a day, and we’ll keep them ready for you to try — with help on fit and alterations.</p>
            <ol className="mt-6 flex flex-col gap-2 text-sm">
              <li>1. Save blouses to your <Link to="/wishlist" className="text-wine-700 underline">wishlist</Link> (optional)</li>
              <li>2. Send your preferred day below on WhatsApp</li>
              <li>3. The boutique confirms your time</li>
            </ol>
          </Reveal>
          <RevealImage src={img.src} alt={img.alt} className="mx-auto aspect-[4/5] w-full max-w-sm" priority />
        </div>
      </section>

      <div className="container-page grid grid-cols-1 gap-10 py-12 lg:grid-cols-[1fr_380px]">
        <section aria-labelledby="req-h">
          <h2 id="req-h" className="flex items-center gap-2 text-3xl text-wine-900"><CalendarHeart className="size-6 text-gold-ink" aria-hidden />Request a visit</h2>
          <Ornament className="mt-3" />
          {!waNumber ? (
            <p className="mt-6 border border-line bg-sand/50 p-5 text-ink-muted">Visit requests open as soon as the boutique adds its WhatsApp number. Meanwhile, please <Link to="/contact" className="text-wine-700 underline">contact us</Link>.</p>
          ) : (
            <form onSubmit={send} noValidate className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <TextField label="Your name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
              <TextField label="Preferred date" required type="date" min={today} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                hint={dayInfo ? (dayInfo.closed ? `Closed on ${dayInfo.day}s` : `Open ${dayInfo.open}–${dayInfo.close} on ${dayInfo.day}s`) : undefined} />
              <SelectField label="Time of day" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })}>
                {['Morning', 'Afternoon', 'Evening'].map((v) => <option key={v}>{v}</option>)}</SelectField>
              <SelectField label="Number of visitors" value={form.people} onChange={(e) => setForm({ ...form, people: e.target.value })}>
                {['1', '2', '3', '4', '5+'].map((v) => <option key={v}>{v}</option>)}</SelectField>
              {(shortlist.data?.length ?? 0) > 0 && (
                <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-medium">Blouses to keep ready (from your wishlist)</legend>
                  <div className="grid gap-2 sm:grid-cols-2">{shortlist.data!.map((p) => <Checkbox key={p.id} label={p.name} checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />)}</div>
                </fieldset>
              )}
              <TextAreaField label="Anything else?" optionalLabel value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} shellClassName="sm:col-span-2" placeholder="e.g. Looking for a bridal blouse for a February wedding" />
              {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" className="w-full whitespace-normal sm:w-auto"><MessageCircle className="size-4" aria-hidden />Send request on WhatsApp</Button>
                <p className="mt-3 text-xs text-ink-muted">Opens WhatsApp with your request written for you — nothing is sent until you press send there. Online booking with live time slots is coming soon.</p>
              </div>
            </form>
          )}
        </section>

        <aside className="flex flex-col gap-6" aria-label="Boutique details">
          <div className="border border-line bg-white/60 p-6">
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold"><MapPin className="size-5 text-gold-ink" aria-hidden />Where to find us</h2>
            <p className="mt-3 text-sm text-ink-muted">{(s?.['store.address'] as string) || 'Boutique address will be published here soon.'}</p>
            {s?.['store.map_url'] && <a href={s['store.map_url'] as string} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium text-wine-700 underline">Get directions (opens maps)</a>}
            {s?.['store.phone'] && <a href={`tel:${s['store.phone']}`} className="mt-3 flex items-center gap-2 text-sm"><Phone className="size-4 text-gold-ink" aria-hidden />{s['store.phone'] as string}</a>}
          </div>
          <div className="border border-line bg-white/60 p-6">
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold"><Clock className="size-5 text-gold-ink" aria-hidden />Opening hours</h2>
            {hours.length ? <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">{hours.map((h) => <div key={h.day} className="contents"><dt className="font-medium">{h.day}</dt><dd className="text-ink-muted">{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</dd></div>)}</dl>
              : <p className="mt-3 text-sm text-ink-muted">Hours will be published here soon.</p>}
          </div>
          <Link to="/try-on" className="flex items-start gap-3 border border-dashed border-gold/70 bg-[#fbf5e8] p-5 text-sm"><Wand2 className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden /><span><strong className="block font-medium">Can’t visit?</strong>Virtual try-on on your own photo is coming soon.</span></Link>
        </aside>
      </div>
    </div>
  )
}
