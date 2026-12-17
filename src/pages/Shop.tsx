import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { SlidersHorizontal, X, Search } from 'lucide-react'
import { supabase, friendlyError } from '@/lib/supabase'
import { PRODUCT_CARD_SELECT, useCategories, useCollections } from '@/lib/queries'
import { parseSearch } from '@/lib/searchParse'
import { usePrefs } from '@/lib/preferences'
import { track } from '@/lib/analytics'
import { cn, formatINR } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Product } from '@/lib/types'
import { ProductGrid } from '@/components/shop/ProductCard'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Sheet } from '@/components/ui/sheet'
import { saveRecent } from '@/components/layout/SearchOverlay'

const PAGE = 24
const SORTS = [
  { v: 'relevance', label: 'Most relevant' }, { v: 'newest', label: 'Newest first' }, { v: 'price_asc', label: 'Price: low to high' },
  { v: 'price_desc', label: 'Price: high to low' }, { v: 'popular', label: 'Most popular' }, { v: 'rating', label: 'Highest rated' },
]
const ATTRS = [
  { key: 'fabric', label: 'Fabric' }, { key: 'neckline', label: 'Neckline' }, { key: 'back_design', label: 'Back design' },
  { key: 'sleeve_length', label: 'Sleeve length' }, { key: 'embroidery', label: 'Embroidery' }, { key: 'closure', label: 'Closure' },
] as const
const PADDING = [{ v: 'padded', label: 'Padded' }, { v: 'non_padded', label: 'Non-padded' }, { v: 'optional', label: 'Padding optional' }]

type Facets = Record<string, string[]> & { occasions: string[]; colours: string[]; sizes: string[] }

function useFacets() {
  return useQuery({
    queryKey: ['facets'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Facets> => {
      const { data, error } = await supabase.from('products')
        .select('fabric, neckline, back_design, sleeve_length, embroidery, closure, occasions, colour_family, product_variants(size)')
        .eq('status', 'published').limit(1000)
      if (error) throw error
      const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter(Boolean).map((x) => x!.trim()))].sort((a, b) => a.localeCompare(b))
      const rows = data ?? []
      const f: Record<string, string[]> = {}
      for (const a of ATTRS) f[a.key] = uniq(rows.map((r) => (r as unknown as Record<string, string | null>)[a.key]))
      return { ...f, occasions: uniq(rows.flatMap((r) => r.occasions ?? [])), colours: uniq(rows.map((r) => r.colour_family)),
        sizes: uniq(rows.flatMap((r) => (r.product_variants ?? []).map((v: { size: string }) => v.size))) } as Facets
    },
  })
}

export default function Shop() {
  const { t, pick } = usePrefs()
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const resultsRef = useRef<HTMLHeadingElement>(null)
  const categories = useCategories()
  const collections = useCollections()
  const facets = useFacets()

  const q = params.get('q') ?? ''
  const parsed = useMemo(() => parseSearch(q), [q])
  const sort = params.get('sort') ?? (q ? 'relevance' : 'newest')
  const category = categories.data?.find((c) => c.slug === params.get('category'))
  const collection = collections.data?.find((c) => c.slug === params.get('collection'))
  const colour = params.get('colour') ?? parsed.colour ?? ''
  const occasion = params.get('occasion') ?? parsed.occasion ?? ''
  const fabric = params.get('fabric') ?? parsed.fabric ?? ''
  const minP = params.get('min') ? Number(params.get('min')) * 100 : parsed.minPricePaise
  const maxP = params.get('max') ? Number(params.get('max')) * 100 : parsed.maxPricePaise

  const filterKey = params.toString()
  const ready = (!params.get('category') || categories.isSuccess) && (!params.get('collection') || collections.isSuccess)

  const results = useInfiniteQuery({
    queryKey: ['shop', filterKey, category?.id, collection?.id],
    enabled: ready,
    initialPageParam: 0,
    getNextPageParam: (last: { items: Product[]; total: number; page: number }) => ((last.page + 1) * PAGE < last.total ? last.page + 1 : undefined),
    queryFn: async ({ pageParam }) => {
      let ids: string[] | null = null
      let ranks = new Map<string, number>()
      const words = parsed.text || (!parsed.colour && !parsed.occasion && !parsed.fabric && !parsed.maxPricePaise && !parsed.minPricePaise ? q : '')
      if (words) {
        const { data, error } = await supabase.rpc('search_products', { q: words, max_results: 60 })
        if (error) throw error
        ids = (data as { id: string; rank: number }[]).map((r) => r.id)
        ranks = new Map((data as { id: string; rank: number }[]).map((r) => [r.id, r.rank]))
        if (!ids.length) return { items: [], total: 0, page: pageParam }
      }
      const extra = [collection ? 'product_collections!inner(collection_id)' : '', params.get('instock') ? 'instock:product_variants!inner(stock_available)' : '', params.get('size') ? 'sz:product_variants!inner(size)' : ''].filter(Boolean)
      let query = supabase.from('products').select([PRODUCT_CARD_SELECT, ...extra].join(', '), { count: 'exact' }).eq('status', 'published')
      if (ids) query = query.in('id', ids)
      if (category) query = query.eq('category_id', category.id)
      if (collection) query = query.eq('product_collections.collection_id', collection.id)
      if (colour) query = query.ilike('colour_family', colour)
      if (occasion) query = query.contains('occasions', [occasion])
      if (fabric) query = query.ilike('fabric', `%${fabric}%`)
      for (const a of ATTRS.slice(1)) { const v = params.get(a.key); if (v) query = query.ilike(a.key, `%${v}%`) }
      if (params.get('padding')) query = query.eq('padding', params.get('padding')!)
      if (params.get('type') === 'readymade') query = query.eq('is_made_to_order', false)
      if (params.get('type') === 'mto') query = query.eq('is_made_to_order', true)
      if (params.get('bestseller')) query = query.eq('is_bestseller', true)
      if (params.get('rating')) query = query.gte('rating_avg', Number(params.get('rating')))
      if (params.get('instock')) query = query.gt('instock.stock_available', 0)
      if (params.get('size')) query = query.eq('sz.size', params.get('size')!)
      if (minP) query = query.gte('price_paise', minP)
      if (maxP) query = query.lte('price_paise', maxP)
      const order = { newest: ['published_at', false], price_asc: ['price_paise', true], price_desc: ['price_paise', false], popular: ['view_count', false], rating: ['rating_avg', false], relevance: ['published_at', false] }[sort] ?? ['published_at', false]
      query = query.order(order[0] as string, { ascending: order[1] as boolean }).order('id')
      if (!(ids && sort === 'relevance')) query = query.range(pageParam * PAGE, pageParam * PAGE + PAGE - 1)
      const { data, error, count } = await query
      if (error) throw error
      let items = data as unknown as Product[]
      if (ids && sort === 'relevance') {
        items = [...items].sort((a, b) => (ranks.get(b.id) ?? 0) - (ranks.get(a.id) ?? 0)).slice(pageParam * PAGE, pageParam * PAGE + PAGE)
      }
      return { items, total: count ?? items.length, page: pageParam }
    },
  })

  const items = results.data?.pages.flatMap((p) => p.items) ?? []
  const total = results.data?.pages[0]?.total ?? 0

  // Search analytics (incl. zero-result searches so the owner can see what people want)
  useEffect(() => {
    if (!q || !results.isSuccess) return
    saveRecent(q)
    track(total === 0 ? 'search_zero' : 'search', { term: q })
  }, [q, results.isSuccess, total])

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    next.delete('page')
    setParams(next, { replace: false })
  }

  const active: { key: string; label: string }[] = []
  if (q) active.push({ key: 'q', label: `“${q}”` })
  if (category) active.push({ key: 'category', label: category.name })
  if (collection) active.push({ key: 'collection', label: collection.name })
  for (const k of ['colour', 'occasion', 'fabric', 'neckline', 'back_design', 'sleeve_length', 'embroidery', 'closure', 'padding', 'size'] as const) {
    const v = params.get(k); if (v) active.push({ key: k, label: v.replace('_', ' ') })
  }
  if (params.get('type')) active.push({ key: 'type', label: params.get('type') === 'mto' ? 'Made to order' : 'Readymade' })
  if (params.get('instock')) active.push({ key: 'instock', label: 'In stock' })
  if (params.get('min') || params.get('max')) active.push({ key: 'price', label: `${params.get('min') ? '₹' + params.get('min') : '₹0'}–${params.get('max') ? '₹' + params.get('max') : 'any'}` })
  if (params.get('rating')) active.push({ key: 'rating', label: `${params.get('rating')}★ & up` })
  if (params.get('bestseller')) active.push({ key: 'bestseller', label: 'Bestsellers' })

  const heading = collection ? pick(collection.name, collection.name_hi) : category ? pick(category.name, category.name_hi) : q ? `Results for “${q}”` : occasion ? `${occasion[0].toUpperCase()}${occasion.slice(1)} blouses` : 'All blouses'
  useMeta({ title: heading, description: collection?.description ?? category?.description ?? `Shop ${heading.toLowerCase()} at Yakshi’s Blouse Corner. Delivery across India.`, noindex: Boolean(q) })

  const filterPanel = (
    <div className="flex flex-col gap-8">
      <FilterGroup title="Price">
        <PriceFilter min={params.get('min')} max={params.get('max')} onApply={(mn, mx) => { const n = new URLSearchParams(params); mn ? n.set('min', mn) : n.delete('min'); mx ? n.set('max', mx) : n.delete('max'); setParams(n) }} />
      </FilterGroup>
      {(categories.data?.length ?? 0) > 0 && (
        <FilterGroup title="Category">
          <RadioList name="category" value={params.get('category') ?? ''} onChange={(v) => setParam('category', v)} options={categories.data!.map((c) => ({ v: c.slug, label: pick(c.name, c.name_hi) }))} />
        </FilterGroup>
      )}
      {(facets.data?.colours.length ?? 0) > 0 && (
        <FilterGroup title="Colour">
          <RadioList name="colour" value={colour} onChange={(v) => setParam('colour', v)} options={facets.data!.colours.map((c) => ({ v: c.toLowerCase(), label: c }))} />
        </FilterGroup>
      )}
      {(facets.data?.sizes.length ?? 0) > 0 && (
        <FilterGroup title="Size">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
            {facets.data!.sizes.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={params.get('size') === s} onClick={() => setParam('size', params.get('size') === s ? null : s)}
                className={cn('h-11 min-w-11 border px-3 text-sm', params.get('size') === s ? 'border-wine-700 bg-wine-700 text-ivory' : 'border-line hover:border-wine-700')}>{s}</button>
            ))}
          </div>
        </FilterGroup>
      )}
      {(facets.data?.occasions.length ?? 0) > 0 && (
        <FilterGroup title="Occasion">
          <RadioList name="occasion" value={occasion} onChange={(v) => setParam('occasion', v)} options={facets.data!.occasions.map((o) => ({ v: o, label: o[0].toUpperCase() + o.slice(1) }))} />
        </FilterGroup>
      )}
      {ATTRS.map((a) => (facets.data?.[a.key]?.length ?? 0) > 0 && (
        <FilterGroup key={a.key} title={a.label}>
          <RadioList name={a.key} value={(a.key === 'fabric' ? fabric : params.get(a.key)) ?? ''} onChange={(v) => setParam(a.key, v)} options={facets.data![a.key].map((x) => ({ v: x.toLowerCase(), label: x }))} />
        </FilterGroup>
      ))}
      <FilterGroup title="Padding"><RadioList name="padding" value={params.get('padding') ?? ''} onChange={(v) => setParam('padding', v)} options={PADDING} /></FilterGroup>
      <FilterGroup title="Type"><RadioList name="type" value={params.get('type') ?? ''} onChange={(v) => setParam('type', v)} options={[{ v: 'readymade', label: 'Readymade' }, { v: 'mto', label: 'Made to order' }]} /></FilterGroup>
      <FilterGroup title="Availability">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-wine-700" checked={Boolean(params.get('instock'))} onChange={(e) => setParam('instock', e.target.checked ? '1' : null)} />In stock only</label>
      </FilterGroup>
      <FilterGroup title="Customer rating"><RadioList name="rating" value={params.get('rating') ?? ''} onChange={(v) => setParam('rating', v)} options={[{ v: '4', label: '4★ & above' }, { v: '3', label: '3★ & above' }]} /></FilterGroup>
    </div>
  )

  return (
    <div className="container-page pb-10 pt-8 md:pt-12">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink-muted">
        <ol className="flex flex-wrap gap-2"><li><Link to="/" className="hover:text-wine-700">Home</Link></li><li aria-hidden>/</li><li aria-current="page" className="text-ink">{heading}</li></ol>
      </nav>
      <header className="mb-8 flex flex-col gap-3 border-b border-line pb-6">
        <h1 ref={resultsRef} tabIndex={-1} className="text-4xl text-wine-900 focus:outline-none md:text-6xl">{heading}</h1>
        {(collection?.description || category?.description) && <p className="max-w-2xl text-ink-muted">{collection?.description ?? category?.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-ink-muted" aria-live="polite">{results.isLoading ? t('loading') : t('results', { n: total })}</p>
          <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setFiltersOpen(true)}><SlidersHorizontal className="size-4" aria-hidden />{t('filters')}{active.length ? ` (${active.length})` : ''}</Button>
          <label className="flex items-center gap-2 text-sm"><span className="text-ink-muted">{t('sort')}</span>
            <select value={sort} onChange={(e) => setParam('sort', e.target.value)} className="h-10 border border-line bg-white/70 px-3 text-sm focus:border-wine-700">
              {SORTS.filter((s) => s.v !== 'relevance' || q).map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
            </select>
          </label>
        </div>
        {active.length > 0 && (
          <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
            {active.map((a) => (
              <li key={a.key}><button type="button" onClick={() => { if (a.key === 'price') { const n = new URLSearchParams(params); n.delete('min'); n.delete('max'); setParams(n) } else setParam(a.key, null) }}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-wine-50 px-3 text-sm capitalize text-wine-800 hover:bg-wine-100" aria-label={`Remove filter ${a.label}`}>{a.label}<X className="size-3.5" aria-hidden /></button></li>
            ))}
            <li><button type="button" onClick={() => setParams(new URLSearchParams())} className="text-sm font-medium text-wine-700 underline underline-offset-4">{t('clearAll')}</button></li>
          </ul>
        )}
      </header>

      <div className="grid gap-10 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block" aria-label={t('filters')}>{filterPanel}</aside>
        <section aria-labelledby="results-h">
          <h2 id="results-h" className="sr-only">Products</h2>
          {results.isError ? <ErrorState message={friendlyError(results.error)} onRetry={() => results.refetch()} />
            : !results.isLoading && items.length === 0 ? (
              <EmptyState icon={<Search className="size-7" aria-hidden />} title={t('noResults')}
                action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={() => setParams(new URLSearchParams())}>See all blouses</Button><Button variant="secondary" asChild><Link to="/contact">Ask us</Link></Button></div>}>
                <p>Try fewer filters, a different spelling, or a simpler word like “silk” or “bridal”.{q && ' We’ve noted your search so we can stock what you’re looking for.'}</p>
              </EmptyState>
            ) : (
              <>
                <ProductGrid products={items} loading={results.isLoading} />
                {results.hasNextPage && (
                  <div className="mt-12 flex flex-col items-center gap-3">
                    <p className="text-sm text-ink-muted">Showing {items.length} of {total}</p>
                    <Button variant="secondary" onClick={() => results.fetchNextPage()} loading={results.isFetchingNextPage}>Load more designs</Button>
                  </div>
                )}
              </>
            )}
        </section>
      </div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen} side="left" title={t('filters')}
        footer={<div className="flex gap-3"><Button variant="secondary" className="flex-1" onClick={() => setParams(new URLSearchParams(q ? { q } : {}))}>{t('clearAll')}</Button><Button className="flex-1" onClick={() => setFiltersOpen(false)}>Show {total} results</Button></div>}>
        <div className="p-6">{filterPanel}</div>
      </Sheet>
    </div>
  )
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-5">
      <legend className="eyebrow mb-3 float-left w-full">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  )
}

function RadioList({ name, value, onChange, options }: { name: string; value: string; onChange: (v: string | null) => void; options: { v: string; label: string }[] }) {
  return (
    <ul className="flex flex-col">
      {options.map((o) => (
        <li key={o.v}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm capitalize hover:text-wine-700">
            <input type="checkbox" name={name} className="size-5 accent-wine-700" checked={value.toLowerCase() === o.v.toLowerCase()} onChange={(e) => onChange(e.target.checked ? o.v : null)} />
            {o.label}
          </label>
        </li>
      ))}
    </ul>
  )
}

function PriceFilter({ min, max, onApply }: { min: string | null; max: string | null; onApply: (min: string, max: string) => void }) {
  const [mn, setMn] = useState(min ?? '')
  const [mx, setMx] = useState(max ?? '')
  useEffect(() => { setMn(min ?? ''); setMx(max ?? '') }, [min, max])
  const presets = [[0, 1500], [1500, 3000], [3000, 6000], [6000, 0]]
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-2">
        {presets.map(([a, b]) => (
          <li key={`${a}-${b}`}><button type="button" onClick={() => onApply(a ? String(a) : '', b ? String(b) : '')} className="h-10 border border-line px-3 text-sm hover:border-wine-700">
            {b ? `${a ? formatINR(a * 100) + '–' : 'Under '}${formatINR(b * 100)}` : `${formatINR(a * 100)}+`}</button></li>
        ))}
      </ul>
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); onApply(mn, mx) }}>
        <label className="flex flex-1 flex-col gap-1 text-xs text-ink-muted">Min ₹<input inputMode="numeric" pattern="[0-9]*" value={mn} onChange={(e) => setMn(e.target.value.replace(/\D/g, ''))} className="h-10 w-full border border-line bg-white/70 px-2 text-sm text-ink" /></label>
        <label className="flex flex-1 flex-col gap-1 text-xs text-ink-muted">Max ₹<input inputMode="numeric" pattern="[0-9]*" value={mx} onChange={(e) => setMx(e.target.value.replace(/\D/g, ''))} className="h-10 w-full border border-line bg-white/70 px-2 text-sm text-ink" /></label>
        <Button type="submit" size="sm" variant="secondary">Apply</Button>
      </form>
    </div>
  )
}
