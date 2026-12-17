import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Download, Search } from 'lucide-react'
import { supabase, friendlyError } from '@/lib/supabase'
import { cn, formatDateTime, formatINR } from '@/lib/format'
import type { Order } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Badge, ErrorState, Skeleton } from '@/components/ui/misc'
import { STATUS_LABEL } from '@/components/shop/OrderTimeline'
import { AdminHeader } from './AdminApp'

const VIEWS = [
  { v: 'todo', label: 'To do' }, { v: 'verify', label: 'UPI to verify' }, { v: 'shipped', label: 'On the way' },
  { v: 'done', label: 'Delivered' }, { v: 'closed', label: 'Cancelled / returns' }, { v: 'all', label: 'All' },
]

function csvCell(v: unknown) { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') ?? 'todo'
  const [q, setQ] = useState('')
  const list = useQuery({
    queryKey: ['admin-orders', view, q],
    queryFn: async () => {
      let query = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(300)
      if (view === 'todo') query = query.in('status', ['placed', 'payment_verified', 'confirmed', 'processing', 'packed'])
      if (view === 'verify') query = query.eq('payment_status', 'submitted')
      if (view === 'shipped') query = query.in('status', ['shipped', 'out_for_delivery'])
      if (view === 'done') query = query.eq('status', 'delivered')
      if (view === 'closed') query = query.in('status', ['cancelled', 'return_requested', 'returned', 'exchange_requested', 'refunded', 'rto'])
      const term = q.trim()
      if (term) query = /^\d{10}$/.test(term) ? query.eq('phone', term) : query.or(`order_number.ilike.%${term.replace(/[,()]/g, '')}%,customer_name.ilike.%${term.replace(/[,()]/g, '')}%`)
      const { data, error } = await query
      if (error) throw error
      return data as Order[]
    },
  })

  function exportCsv() {
    if (!list.data?.length) return
    const cols: (keyof Order)[] = ['order_number', 'created_at', 'status', 'payment_method', 'payment_status', 'customer_name', 'phone', 'email', 'city', 'state', 'pincode', 'subtotal_paise', 'discount_paise', 'shipping_paise', 'cod_fee_paise', 'total_paise', 'courier_name', 'tracking_number']
    const rows = [cols.join(','), ...list.data.map((o) => cols.map((c) => csvCell(c.endsWith('_paise') ? (o[c] as number) / 100 : o[c])).join(','))]
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `orders-${view}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url)
  }

  return (
    <>
      <AdminHeader title="Orders" description="Open an order to confirm it, add the courier tracking number, or verify a UPI payment."
        actions={<Button variant="secondary" size="sm" onClick={exportCsv} disabled={!list.data?.length}><Download className="size-4" aria-hidden />Export CSV</Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Order views" className="no-scrollbar flex max-w-full overflow-x-auto border border-line bg-ivory">
          {VIEWS.map((v) => <button key={v.v} role="tab" type="button" aria-selected={view === v.v} onClick={() => setParams({ view: v.v })} className={cn('h-10 shrink-0 px-4 text-sm', view === v.v ? 'bg-wine-700 text-ivory' : 'hover:bg-sand')}>{v.label}</button>)}
        </div>
        <label className="relative ml-auto w-full sm:w-72"><span className="sr-only">Search orders</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order no., name or mobile" className="h-10 w-full border border-line bg-ivory pl-9 pr-3 text-sm focus:border-wine-700" /></label>
      </div>
      {list.isError ? <ErrorState message={friendlyError(list.error)} onRetry={() => list.refetch()} /> : list.isLoading ? <Skeleton className="h-64 w-full" /> : !list.data?.length ? (
        <p className="border border-dashed border-line bg-ivory p-10 text-center text-ink-muted">{view === 'todo' ? 'Nothing waiting — you’re all caught up.' : 'No orders in this view.'}</p>
      ) : (
        <ul className="grid gap-3">
          {list.data.map((o) => (
            <li key={o.id}><Link to={`/admin/orders/${o.id}`} className="grid gap-1 border border-line bg-ivory p-4 hover:border-wine-700 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{o.order_number}</span><span className="text-ink-muted">· {o.customer_name} · {o.delivery_mode === 'pickup' ? 'Pickup' : `${o.city}, ${o.state}`}</span></p>
                <p className="text-sm text-ink-muted">{formatDateTime(o.created_at)} · {o.payment_method === 'cod' ? 'COD' : o.payment_method === 'upi_manual' ? 'UPI' : 'Pay at boutique'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {o.payment_status === 'submitted' && <Badge tone="warning">Verify UPI</Badge>}
                <Badge tone={o.status === 'delivered' ? 'success' : o.status === 'cancelled' ? 'danger' : 'neutral'}>{STATUS_LABEL[o.status]}</Badge>
                <span className="font-semibold">{formatINR(o.total_paise)}</span>
              </div>
            </Link></li>
          ))}
        </ul>
      )}
    </>
  )
}
