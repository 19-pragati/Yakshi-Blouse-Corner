import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PackagePlus, Search } from 'lucide-react'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { cn, formatINR } from '@/lib/format'
import type { Product, ProductStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge, ErrorState, Skeleton } from '@/components/ui/misc'
import { AdminHeader } from './AdminApp'

const TABS: { v: ProductStatus | 'all'; label: string }[] = [{ v: 'all', label: 'All' }, { v: 'published', label: 'Live' }, { v: 'draft', label: 'Drafts' }, { v: 'archived', label: 'Archived' }]

export default function Products() {
  const [status, setStatus] = useState<ProductStatus | 'all'>('all')
  const [q, setQ] = useState('')
  const list = useQuery({
    queryKey: ['admin-products', status, q],
    queryFn: async () => {
      let query = supabase.from('products').select('id, slug, name, status, price_paise, is_made_to_order, updated_at, product_images(storage_path, thumb_path, is_cover, sort_order), product_variants(stock_available, is_active)')
        .order('updated_at', { ascending: false }).limit(200)
      if (status !== 'all') query = query.eq('status', status)
      else query = query.neq('status', 'archived')
      if (q.trim()) query = query.ilike('name', `%${q.trim()}%`)
      const { data, error } = await query
      if (error) throw error
      return data as unknown as Product[]
    },
  })

  return (
    <>
      <AdminHeader title="Products" description="Everything you sell. Drafts are only visible to you; press Publish to put a blouse on the shop."
        actions={<Button asChild><Link to="/admin/products/new"><PackagePlus className="size-4" aria-hidden />Add a blouse</Link></Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Filter by status" className="flex border border-line bg-ivory">
          {TABS.map((t) => <button key={t.v} role="tab" type="button" aria-selected={status === t.v} onClick={() => setStatus(t.v)} className={cn('h-10 px-4 text-sm', status === t.v ? 'bg-wine-700 text-ivory' : 'hover:bg-sand')}>{t.label}</button>)}
        </div>
        <label className="relative ml-auto w-full sm:w-72"><span className="sr-only">Search products</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="h-10 w-full border border-line bg-ivory pl-9 pr-3 text-sm focus:border-wine-700" /></label>
      </div>
      {list.isError ? <ErrorState message={friendlyError(list.error)} onRetry={() => list.refetch()} /> : list.isLoading ? <Skeleton className="h-64 w-full" /> : !list.data?.length ? (
        <div className="border border-dashed border-line bg-ivory p-12 text-center">
          <p className="font-display text-2xl text-wine-900">{q ? 'No products match that name' : 'No blouses here yet'}</p>
          <p className="mt-2 text-sm text-ink-muted">Add your first blouse — it takes about two minutes with photos from your phone.</p>
          <Button asChild className="mt-5"><Link to="/admin/products/new">Add a blouse</Link></Button>
        </div>
      ) : (
        <ul className="grid gap-3">
          {list.data.map((p) => {
            const img = [...(p.product_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)[0]
            const stock = (p.product_variants ?? []).filter((v) => v.is_active).reduce((n, v) => n + v.stock_available, 0)
            return (
              <li key={p.id}><Link to={`/admin/products/${p.id}`} className="flex items-center gap-4 border border-line bg-ivory p-3 hover:border-wine-700">
                <div className="h-20 w-16 shrink-0 bg-sand">{img && <img src={catalogueUrl(img.thumb_path ?? img.storage_path)} alt="" className="h-full w-full object-cover" loading="lazy" />}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-sm text-ink-muted">{formatINR(p.price_paise)} · {p.is_made_to_order ? 'Made to order' : `${stock} in stock`}</p>
                </div>
                <Badge tone={p.status === 'published' ? 'success' : p.status === 'draft' ? 'warning' : 'neutral'}>{p.status === 'published' ? 'Live' : p.status}</Badge>
              </Link></li>
            )
          })}
        </ul>
      )}
    </>
  )
}
