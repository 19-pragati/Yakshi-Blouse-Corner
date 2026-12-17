import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowRight, IndianRupee, Package, PackagePlus, ShoppingCart, Wallet } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { formatDate, formatINR } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/misc'
import { STATUS_LABEL } from '@/components/shop/OrderTimeline'
import type { Order } from '@/lib/types'
import { AdminHeader, Panel } from './AdminApp'

export default function Dashboard() {
  const { can, user } = useAuth()
  const seeOrders = can('order_manager', 'support')
  const seeProducts = can('product_manager')

  const stats = useQuery({
    queryKey: ['admin-stats'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const since30 = new Date(Date.now() - 30 * 864e5).toISOString()
      const today = new Date(); today.setHours(0, 0, 0, 0)
      const out: Record<string, number> = {}
      const jobs: Promise<void>[] = []
      if (seeOrders) {
        jobs.push((async () => {
          const { data } = await supabase.from('orders').select('total_paise, status, created_at').gte('created_at', since30).limit(5000)
          const valid = (data ?? []).filter((o) => !['cancelled', 'rto', 'refunded'].includes(o.status))
          out.revenue30 = valid.reduce((n, o) => n + o.total_paise, 0)
          out.orders30 = valid.length
          out.ordersToday = (data ?? []).filter((o) => new Date(o.created_at) >= today).length
        })())
        jobs.push((async () => { const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['placed', 'payment_verified', 'confirmed', 'processing', 'packed']); out.toFulfil = count ?? 0 })())
        jobs.push((async () => { const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('payment_status', 'submitted'); out.toVerify = count ?? 0 })())
      }
      if (seeProducts) {
        jobs.push((async () => { const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', 'published'); out.published = count ?? 0 })())
        jobs.push((async () => { const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', 'draft'); out.drafts = count ?? 0 })())
        jobs.push((async () => {
          const { data } = await supabase.from('product_variants').select('stock_available, low_stock_threshold, is_active, products!inner(is_made_to_order, status)').eq('is_active', true).eq('products.is_made_to_order', false).eq('products.status', 'published').limit(5000)
          out.lowStock = (data ?? []).filter((v) => v.stock_available <= v.low_stock_threshold).length
        })())
      }
      await Promise.all(jobs)
      return out
    },
  })

  const recent = useQuery({
    queryKey: ['admin-recent-orders'],
    enabled: seeOrders,
    queryFn: async () => { const { data } = await supabase.from('orders').select('id, order_number, customer_name, total_paise, status, payment_status, created_at').order('created_at', { ascending: false }).limit(8); return (data ?? []) as Order[] },
  })

  const s = stats.data
  const cards = [
    seeOrders && { label: 'Orders today', value: s?.ordersToday, icon: ShoppingCart, to: '/admin/orders' },
    seeOrders && { label: 'Waiting to be packed / shipped', value: s?.toFulfil, icon: Package, to: '/admin/orders?view=todo', alert: (s?.toFulfil ?? 0) > 0 },
    seeOrders && { label: 'UPI payments to verify', value: s?.toVerify, icon: Wallet, to: '/admin/orders?view=verify', alert: (s?.toVerify ?? 0) > 0 },
    seeOrders && { label: 'Sales, last 30 days', value: s ? formatINR(s.revenue30) : undefined, sub: s ? `${s.orders30} orders (excl. cancelled)` : undefined, icon: IndianRupee, to: '/admin/orders' },
    seeProducts && { label: 'Blouses live on the shop', value: s?.published, sub: s?.drafts ? `${s.drafts} drafts` : undefined, icon: Package, to: '/admin/products' },
    seeProducts && { label: 'Sizes running low', value: s?.lowStock, icon: AlertTriangle, to: '/admin/inventory?low=1', alert: (s?.lowStock ?? 0) > 0 },
  ].filter(Boolean) as { label: string; value?: number | string; sub?: string; icon: typeof Package; to: string; alert?: boolean }[]

  return (
    <>
      <AdminHeader title={`Namaste${user?.user_metadata?.full_name ? `, ${String(user.user_metadata.full_name).split(' ')[0]}` : ''}`} description="Here’s what needs your attention today. All numbers come straight from your shop’s records."
        actions={seeProducts && <Button asChild><Link to="/admin/products/new"><PackagePlus className="size-4" aria-hidden />Add a blouse</Link></Button>} />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <li key={c.label}><Link to={c.to} className="group flex h-full items-start gap-4 border border-line bg-ivory p-5 hover:border-wine-700">
            <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${c.alert ? 'bg-[#fbefd5] text-warning' : 'bg-sand text-wine-700'}`}><c.icon className="size-5" aria-hidden /></span>
            <span className="flex-1"><span className="block text-sm text-ink-muted">{c.label}</span>
              {stats.isLoading ? <Skeleton className="mt-1 h-8 w-20" /> : <span className="block font-display text-3xl">{c.value ?? 0}</span>}
              {c.sub && <span className="text-xs text-ink-muted">{c.sub}</span>}</span>
            <ArrowRight className="size-4 text-ink-muted transition-transform group-hover:translate-x-1" aria-hidden />
          </Link></li>
        ))}
      </ul>
      {seeOrders && (
        <Panel title="Latest orders" className="mt-8" actions={<Link to="/admin/orders" className="text-sm text-wine-700 underline">All orders</Link>}>
          {recent.isLoading ? <Skeleton className="h-40 w-full" /> : !recent.data?.length ? <p className="text-sm text-ink-muted">No orders yet. They’ll appear here the moment a customer checks out.</p> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">Latest orders</caption>
              <thead><tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted"><th scope="col" className="py-2">Order</th><th scope="col">Customer</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col" className="text-right">Total</th></tr></thead>
              <tbody>{recent.data.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0"><td className="py-3"><Link to={`/admin/orders/${o.id}`} className="font-medium text-wine-700 underline-offset-4 hover:underline">{o.order_number}</Link></td>
                  <td>{o.customer_name}</td><td>{formatDate(o.created_at)}</td><td>{STATUS_LABEL[o.status]}{o.payment_status === 'submitted' ? ' · UPI to verify' : ''}</td><td className="text-right">{formatINR(o.total_paise)}</td></tr>
              ))}</tbody></table></div>
          )}
        </Panel>
      )}
      <Panel title="Getting started" className="mt-8">
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li><Link to="/admin/settings" className="text-wine-700 underline">Shop settings</Link>: add your WhatsApp number, address, hours, and delivery charges (no delivery zones = checkout can’t take orders).</li>
          <li><Link to="/admin/categories" className="text-wine-700 underline">Categories</Link>: create the groups you sell (e.g. Bridal, Silk, Readymade).</li>
          <li><Link to="/admin/products/new" className="text-wine-700 underline">Add a blouse</Link>: take photos with your phone, add sizes and stock, then press Publish.</li>
          <li><Link to="/admin/pages" className="text-wine-700 underline">Policies</Link>: read and approve the shipping, return and privacy pages before launch.</li>
        </ol>
      </Panel>
    </>
  )
}
