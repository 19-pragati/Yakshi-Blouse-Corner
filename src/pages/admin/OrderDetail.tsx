import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, Phone, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { formatDateTime, formatINR, whatsappLink } from '@/lib/format'
import type { Order, OrderHistoryEntry, OrderItem, OrderStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { SelectField, TextField } from '@/components/ui/field'
import { Badge, Skeleton } from '@/components/ui/misc'
import { OrderTimeline, STATUS_LABEL } from '@/components/shop/OrderTimeline'
import { AdminHeader, Panel } from './AdminApp'

// What can sensibly come next from each status (keeps the owner from skipping steps by accident).
const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  placed: ['confirmed', 'cancelled'], payment_pending: ['cancelled'], payment_verified: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'packed', 'cancelled'], processing: ['packed', 'cancelled'], packed: ['shipped', 'delivered', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'rto'], out_for_delivery: ['delivered', 'rto'],
  delivered: ['return_requested', 'exchange_requested'], return_requested: ['returned', 'delivered'], exchange_requested: ['returned', 'delivered'],
  returned: ['refunded'], rto: ['refunded'],
}

export default function OrderDetail() {
  const { id = '' } = useParams()
  const { can } = useAuth()
  const qc = useQueryClient()
  const canEdit = can('order_manager')
  const q = useQuery({
    queryKey: ['admin-order', id],
    queryFn: async () => {
      const { data: o, error } = await supabase.from('orders').select('*').eq('id', id).single()
      if (error) throw error
      const { data } = await supabase.rpc('get_order', { p_order_number: (o as Order).order_number, p_token: null })
      return { order: o as Order, items: (data?.items ?? []) as OrderItem[], history: (data?.history ?? []) as OrderHistoryEntry[] }
    },
  })
  const [next, setNext] = useState<OrderStatus | ''>('')
  const [note, setNote] = useState('')
  const [courier, setCourier] = useState('')
  const [tracking, setTracking] = useState('')
  const [trackingUrl, setTrackingUrl] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (q.data) { setCourier(q.data.order.courier_name ?? ''); setTracking(q.data.order.tracking_number ?? ''); setTrackingUrl(q.data.order.tracking_url ?? '') } }, [q.data])

  if (q.isLoading) return <Skeleton className="h-96 w-full" />
  if (q.isError || !q.data) return <p className="text-danger">{friendlyError(q.error)}</p>
  const { order: o, items, history } = q.data
  const options = NEXT[o.status] ?? []
  const wa = whatsappLink(o.phone, `Hello ${o.customer_name.split(' ')[0]}, this is Yakshi’s Blouse Corner about your order ${o.order_number}.`)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-order', id] }); qc.invalidateQueries({ queryKey: ['admin-orders'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }) }

  async function updateStatus(e: React.FormEvent) {
    e.preventDefault()
    if (!next) return
    if (next === 'cancelled' && !confirm(`Cancel order ${o.order_number}? Stock will be put back. Remember to tell the customer.`)) return
    if (next === 'refunded' && !confirm('Mark as refunded? Only do this after you have actually sent the money back.')) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_update_order', { p_order: o.id, p_status: next, p_note: note || null, p_courier: courier || null, p_tracking: tracking || null, p_tracking_url: trackingUrl || null })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success(`Order marked “${STATUS_LABEL[next]}”`); setNext(''); setNote(''); refresh()
  }

  async function verify(ok: boolean) {
    const reason = ok ? null : prompt('Why couldn’t you verify it? (The customer will see this.)', 'No matching payment found for that UTR')
    if (!ok && reason === null) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_verify_payment', { p_order: o.id, p_verified: ok, p_note: reason })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success(ok ? 'Payment verified' : 'Customer will be asked to re-check the payment'); refresh()
  }

  return (
    <>
      <Link to="/admin/orders" className="mb-4 inline-flex items-center gap-2 text-sm text-wine-700"><ArrowLeft className="size-4" aria-hidden />All orders</Link>
      <AdminHeader title={`Order ${o.order_number}`} description={`Placed ${formatDateTime(o.created_at)}`}
        actions={<>
          {wa && <Button asChild variant="secondary" size="sm"><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" aria-hidden />WhatsApp customer</a></Button>}
          <Button asChild variant="secondary" size="sm"><a href={`tel:${o.phone}`}><Phone className="size-4" aria-hidden />Call</a></Button>
          <Button asChild variant="secondary" size="sm"><a href={`/order/${o.order_number}/invoice`} target="_blank" rel="noopener"><Printer className="size-4" aria-hidden />Invoice</a></Button>
        </>} />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          {o.payment_method === 'upi_manual' && (
            <Panel title="UPI payment">
              <p className="text-sm">Amount due: <strong>{formatINR(o.total_paise, true)}</strong> · Status: <Badge tone={o.payment_status === 'verified' ? 'success' : o.payment_status === 'submitted' ? 'warning' : o.payment_status === 'rejected' ? 'danger' : 'neutral'}>{o.payment_status}</Badge></p>
              {o.upi_txn_ref ? <p className="mt-2 text-sm">Customer’s UTR / reference: <code className="rounded bg-sand px-2 py-0.5">{o.upi_txn_ref}</code></p> : <p className="mt-2 text-sm text-ink-muted">The customer hasn’t sent a payment reference yet.</p>}
              {canEdit && o.payment_status === 'submitted' && (
                <>
                  <p className="mt-3 text-sm text-ink-muted">Open your bank or UPI business app and check that {formatINR(o.total_paise, true)} arrived with this reference. Only then press “Payment received”.</p>
                  <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => verify(true)} loading={busy}>Payment received</Button><Button size="sm" variant="secondary" onClick={() => verify(false)} disabled={busy}>Not found</Button></div>
                </>
              )}
            </Panel>
          )}
          <Panel title="Items">
            <ul className="divide-y divide-line">{items.map((i) => (
              <li key={i.id} className="flex gap-3 py-3"><div className="h-20 w-16 shrink-0 bg-sand">{i.image_path && <img src={catalogueUrl(i.image_path)} alt="" className="h-full w-full object-cover" />}</div>
                <div className="flex-1 text-sm"><p className="font-medium">{i.product_name}</p><p className="text-ink-muted">Size {i.size}{i.colour_name ? ` · ${i.colour_name}` : ''} · SKU {i.sku}</p><p>Qty {i.quantity} × {formatINR(i.unit_price_paise)}</p></div>
                <p className="text-sm font-medium">{formatINR(i.line_total_paise)}</p></li>))}</ul>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-1 border-t border-line pt-3 text-sm">
              <dt className="text-ink-muted">Subtotal</dt><dd>{formatINR(o.subtotal_paise)}</dd>
              {o.discount_paise > 0 && <><dt className="text-ink-muted">Discount ({o.coupon_code})</dt><dd>−{formatINR(o.discount_paise)}</dd></>}
              <dt className="text-ink-muted">Shipping</dt><dd>{formatINR(o.shipping_paise)}</dd>
              {o.cod_fee_paise > 0 && <><dt className="text-ink-muted">COD charge</dt><dd>{formatINR(o.cod_fee_paise)}</dd></>}
              <dt className="font-semibold">Total</dt><dd className="font-semibold">{formatINR(o.total_paise)}</dd>
            </dl>
          </Panel>
          <Panel title="Customer & delivery">
            <div className="grid gap-4 text-sm sm:grid-cols-2">
              <div><p className="font-medium">{o.customer_name}</p><p>{o.phone}</p>{o.email && <p>{o.email}</p>}</div>
              <div>{o.delivery_mode === 'pickup' ? <p className="font-medium">Boutique pickup</p> : <address className="not-italic">{o.address_line1}<br />{o.address_line2 && <>{o.address_line2}<br /></>}{o.landmark && <>Near {o.landmark}<br /></>}{o.city}{o.district ? `, ${o.district}` : ''}<br />{o.state} – {o.pincode}</address>}</div>
              {o.customer_note && <p className="sm:col-span-2"><span className="text-ink-muted">Customer note:</span> {o.customer_note}</p>}
            </div>
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Status"><OrderTimeline status={o.status} history={history} pickup={o.delivery_mode === 'pickup'} /></Panel>
          {canEdit && options.length > 0 && (
            <Panel title="Update this order">
              <form onSubmit={updateStatus} className="flex flex-col gap-4">
                <SelectField label="Move to" value={next} onChange={(e) => setNext(e.target.value as OrderStatus)} required>
                  <option value="">Choose…</option>{options.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</SelectField>
                {(next === 'shipped' || o.status === 'packed') && o.delivery_mode === 'ship' && <>
                  <TextField label="Courier" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="e.g. India Post, DTDC, Delhivery" list="couriers" />
                  <datalist id="couriers">{['India Post', 'DTDC', 'Delhivery', 'Blue Dart', 'Shiprocket', 'Ekart', 'Xpressbees', 'Professional Couriers'].map((c) => <option key={c} value={c} />)}</datalist>
                  <TextField label="Tracking / AWB number" value={tracking} onChange={(e) => setTracking(e.target.value)} />
                  <TextField label="Tracking link" optionalLabel type="url" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} placeholder="https://…" />
                </>}
                <TextField label="Note" optionalLabel value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} hint="Shown to the customer in their order history." />
                <Button type="submit" loading={busy} disabled={!next}>Update order</Button>
              </form>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
