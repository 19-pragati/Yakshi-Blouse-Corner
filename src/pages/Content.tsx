import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import DOMPurify from 'dompurify'
import * as Accordion from '@radix-ui/react-accordion'
import { ChevronDown, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { supabase, catalogueUrl } from '@/lib/supabase'
import { simpleTextToHtml } from '@/lib/simpleText'
import { useCollections, useSettings } from '@/lib/queries'
import { usePrefs } from '@/lib/preferences'
import { whatsappLink } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import { Button } from '@/components/ui/button'
import { EmptyState, Ornament, SectionHeading } from '@/components/ui/misc'
import { PageLoader } from '@/components/layout/PageLoader'

/** Owner-managed policy & info pages. HTML is sanitised before rendering (no scripts, no inline handlers). */
export function CmsPage() {
  const { slug = '' } = useParams()
  const { pick } = usePrefs()
  const q = useQuery({
    queryKey: ['cms', slug],
    queryFn: async () => { const { data, error } = await supabase.from('cms_pages').select('*').eq('slug', slug).eq('is_published', true).maybeSingle(); if (error) throw error; return data },
  })
  useMeta({ title: q.data?.title ?? 'Information' })
  if (q.isLoading) return <PageLoader />
  if (!q.data) return (
    <div className="container-page py-20"><EmptyState title="This page is being prepared" action={<Button asChild><Link to="/contact">Contact us</Link></Button>}>
      <p>We’re finalising this information. Please contact us with any questions in the meantime.</p></EmptyState></div>
  )
  const html = DOMPurify.sanitize(simpleTextToHtml(pick(q.data.body_html, q.data.body_html_hi)), { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'iframe'], FORBID_ATTR: ['style'] })
  return (
    <article className="container-page max-w-3xl py-12 md:py-16">
      <h1 className="text-4xl text-wine-900 md:text-5xl">{pick(q.data.title, q.data.title_hi)}</h1>
      <Ornament className="mt-4" />
      <div className="prose-boutique mt-8" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  )
}

export function Faq() {
  const { pick } = usePrefs()
  useMeta({ title: 'Frequently asked questions' })
  const q = useQuery({ queryKey: ['faqs'], queryFn: async () => { const { data, error } = await supabase.from('faqs').select('*').eq('is_published', true).order('sort_order'); if (error) throw error; return data } })
  return (
    <div className="container-page max-w-3xl py-12 md:py-16">
      <SectionHeading as="h1" title="Questions & answers" eyebrow="Help" />
      {q.isLoading ? <PageLoader /> : !q.data?.length ? <p className="text-center text-ink-muted">Answers are being added. Please <Link to="/contact" className="text-wine-700 underline">contact us</Link> with any question.</p> : (
        <Accordion.Root type="single" collapsible className="border-t border-line">
          {q.data.map((f) => (
            <Accordion.Item key={f.id} value={f.id} className="border-b border-line">
              <Accordion.Header><Accordion.Trigger className="group flex w-full items-center justify-between gap-4 py-5 text-left font-display text-xl">{pick(f.question, f.question_hi)}<ChevronDown className="size-5 shrink-0 transition-transform group-data-[state=open]:rotate-180" aria-hidden /></Accordion.Trigger></Accordion.Header>
              <Accordion.Content className="whitespace-pre-line pb-5 leading-relaxed text-ink-muted">{pick(f.answer, f.answer_hi)}</Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      )}
    </div>
  )
}

export function Contact() {
  const { data: s, isLoading } = useSettings()
  useMeta({ title: 'Contact us', description: 'Contact Yakshi’s Blouse Corner by WhatsApp, phone or email.' })
  const wa = whatsappLink(s?.['store.whatsapp'] as string | null, 'Hello Yakshi’s Blouse Corner, I have a question.')
  const hours = (s?.['store.hours'] as { day: string; open: string; close: string; closed?: boolean }[] | undefined) ?? []
  if (isLoading) return <PageLoader />
  const nothing = !wa && !s?.['store.phone'] && !s?.['store.email'] && !s?.['store.address']
  return (
    <div className="container-page max-w-4xl py-12 md:py-16">
      <SectionHeading as="h1" title="We’d love to hear from you" eyebrow="Contact" >
        <p>Questions about sizing, fabric or your order? Reach us the way that suits you.</p>
      </SectionHeading>
      {nothing ? <p className="text-center text-ink-muted">Contact details will be published here soon.</p> : (
        <div className="grid gap-6 md:grid-cols-2">
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-start gap-4 border border-line p-6 hover:border-wine-700"><MessageCircle className="size-6 text-[#1f7a4d]" aria-hidden /><span><span className="block font-display text-2xl">WhatsApp</span><span className="text-sm text-ink-muted">Fastest reply — chat with us directly (opens WhatsApp)</span></span></a>}
          {s?.['store.phone'] && <a href={`tel:${s['store.phone']}`} className="flex items-start gap-4 border border-line p-6 hover:border-wine-700"><Phone className="size-6 text-gold-ink" aria-hidden /><span><span className="block font-display text-2xl">Call</span><span className="text-sm text-ink-muted">{s['store.phone'] as string}</span></span></a>}
          {s?.['store.email'] && <a href={`mailto:${s['store.email']}`} className="flex items-start gap-4 border border-line p-6 hover:border-wine-700"><Mail className="size-6 text-gold-ink" aria-hidden /><span><span className="block font-display text-2xl">Email</span><span className="text-sm text-ink-muted">{s['store.email'] as string}</span></span></a>}
          {s?.['store.address'] && <div className="flex items-start gap-4 border border-line p-6"><MapPin className="size-6 text-gold-ink" aria-hidden /><span><span className="block font-display text-2xl">Visit</span><span className="text-sm text-ink-muted">{s['store.address'] as string}</span>
            {s?.['store.map_url'] && <a href={s['store.map_url'] as string} target="_blank" rel="noopener noreferrer" className="mt-2 block text-sm font-medium text-wine-700 underline">Get directions (opens maps)</a>}</span></div>}
        </div>
      )}
      {hours.length > 0 && (
        <section className="mt-10 border border-line p-6" aria-labelledby="hours-h"><h2 id="hours-h" className="flex items-center gap-2 text-2xl text-wine-900"><Clock className="size-5" aria-hidden />Boutique hours</h2>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-1 text-sm">{hours.map((h) => <div key={h.day} className="contents"><dt className="font-medium">{h.day}</dt><dd className="text-ink-muted">{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</dd></div>)}</dl></section>
      )}
    </div>
  )
}

export function CollectionsIndex() {
  const { pick } = usePrefs()
  const { data, isLoading } = useCollections()
  useMeta({ title: 'Collections', description: 'Curated collections of designer blouses for bridal, festive, party and everyday wear.' })
  return (
    <div className="container-page py-12 md:py-16">
      <SectionHeading as="h1" eyebrow="Curated" title="Collections" />
      {isLoading ? <PageLoader /> : !data?.length ? <p className="text-center text-ink-muted">Collections are being curated. <Link to="/shop" className="text-wine-700 underline">Browse all blouses</Link>.</p> : (
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            <li key={c.id}><Link to={`/shop?collection=${c.slug}`} className="group block">
              <div className="aspect-[4/5] overflow-hidden bg-sand">{c.banner_path ? <img src={catalogueUrl(c.banner_path)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-[1.2s] group-hover:scale-105" /> : <div className="flex h-full items-center justify-center font-display text-5xl italic text-wine-700/40">{c.name[0]}</div>}</div>
              <h2 className="mt-4 font-display text-3xl text-wine-900">{pick(c.name, c.name_hi)}</h2>{c.tagline && <p className="text-ink-muted">{c.tagline}</p>}
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function NotFound() {
  useMeta({ title: 'Page not found', noindex: true })
  return (
    <div className="container-page py-24"><EmptyState title="We couldn’t find that page" action={<div className="flex gap-3"><Button asChild><Link to="/shop">Browse blouses</Link></Button><Button asChild variant="secondary"><Link to="/">Go home</Link></Button></div>}>
      <p>The link may be old or mistyped. Try searching, or start from our collection.</p></EmptyState></div>
  )
}
