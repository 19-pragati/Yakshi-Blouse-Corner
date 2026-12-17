import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { CheckCircle2, Copy, ExternalLink, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { useSettings } from '@/lib/queries'
import { formatDate, formatINR } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Order, OrderHistoryEntry, OrderItem } from '@/lib/types'
import { OrderTimeline } from '@/components/shop/OrderTimeline'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, Ornament, Skeleton } from '@/components/ui/misc'

interface OrderPayload { order: Order; items: OrderItem[]; history: OrderHistoryEntry[] }

function tokenFor(num: string, fromUrl: string | null) {
  if (fromUrl) return fromUrl
  try { return (JSON.parse(localStorage.getItem('ybc.orders') ?? '{}') as Record<string, string>)[num] ?? null } catch { return null }
}

function UpiPanel({ order, token }: { order: Order; token: string | null }) {
  const { data: s } = useSettings()
  const qc = useQueryClient()
  const [qr, setQr] = useState<string | null>(null)
  const [utr, setUtr] = useState('')
  const [busy, setBusy] = useState(false)
  const upiId = s?.['payments.upi_id'] as string | null
  const payee = (s?.['payments.upi_payee_name'] as string | null) ?? 'Yakshi’s Blouse Corner'
  const link = upiId ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payee)}&am=${(order.total_paise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(order.order_number)}` : null

  useEffect(() => { if (link) QRCode.toDataURL(link, { width: 280, margin: 1, color: { dark: '#3f171c', light: '#ffffff' } }).then(setQr) }, [link])

  if (!upiId) return <p className="text-sm text-ink-muted">Our UPI details will be shared with you on WhatsApp.</p>
  if (order.payment_status === 'verified') return <p className="flex items-center gap-2 font-medium text-success"><CheckCircle2 className="size-5" aria-hidden />Payment verified. Thank you!</p>

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('submit_upi_reference', { p_order_number: order.order_number, p_token: token, p_txn_ref: utr.trim() })
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success('Thank you! We’ll verify your payment and confirm your order.')
    qc.invalidateQueries({ queryKey: ['order'] })
  }

  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-2">
        {qr && <img src={qr} alt={`UPI QR code to pay ${formatINR(order.total_paise, true)} to ${payee}`} className="size-56 border border-line bg-white p-2" />}
        <a href={link!} className="text-sm font-medium text-wine-700 underline md:hidden">Open in UPI app</a>
      </div>
      <div className="flex flex-col gap-3 text-sm">
        <p>Pay <strong className="text-lg">{formatINR(order.total_paise, true)}</strong> to:</p>
        <p className="flex items-center gap-2"><code className="rounded bg-sand px-2 py-1 text-base">{upiId}</code>
          <button type="button" onClick={() => { navigator.clipboard.writeText(upiId); toast.success('UPI ID copied') }} className="flex size-9 items-center justify-center rounded-full hover:bg-sand" aria-label="Copy UPI ID"><Copy className="size-4" aria-hidden /></button></p>
        <p className="text-ink-muted">Please write <strong>{order.order_number}</strong> in the payment note.</p>
        {order.payment_status === 'submitted' ? (
          <p className="border border-line bg-sand/60 p-3">We’ve received your transaction ID <strong>{order.upi_txn_ref}</strong>. We’ll confirm your order once the boutique has checked the payment — usually within a few hours.</p>
        ) : token ? (
          <form onSubmit={submit} className="mt-2 flex flex-col gap-2">
            {order.payment_status === 'rejected' && <p role="alert" className="text-danger">We couldn’t find a payment with the reference you sent{order.payment_note ? ` (${order.payment_note})` : ''}. Please check and send it again, or message us.</p>}
            <label htmlFor="utr" className="font-medium">After paying, enter the UPI transaction ID (UTR / reference no.)</label>
            <div className="flex gap-2">
              <input id="utr" value={utr} onChange={(e) => setUtr(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} inputMode="text" maxLength={40} required className="h-11 min-w-0 flex-1 border border-line bg-white px-3" aria-describedby="utr-hint" />
              <Button type="submit" loading={busy} disabled={utr.length < 6}>Submit</Button>
            </div>
            <p id="utr-hint" className="text-xs text-ink-muted">You’ll find it in your payment app’s transaction details (usually 12 digits). Never share your UPI PIN.</p>
          </form>
        ) : <p className="text-ink-muted">Open the link from your order confirmation to submit the payment reference.</p>}
      </div>
    </div>
  )
}

export default function OrderPage() {
  const { number = '' } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const justPlaced = (location.state as { justPlaced?: boolean } | null)?.justPlaced
  const token = tokenFor(number, params.get('t'))
  useMeta({ title: `Order ${number}`, noindex: true })

  const q = useQuery({
    queryKey: ['order', number, token],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_order', { p_order_number: number, p_token: token })
      if (error) throw error
      return data as OrderPayload | null
    },
  })

  if (q.isLoading) return <div className="container-page max-w-3xl py-16"><Skeleton className="h-12 w-2/3" /><Skeleton className="mt-6 h-64 w-full" /></div>
  if (q.isError) return <div className="container-page py-16"><ErrorState message={friendlyError(q.error)} onRetry={() => q.refetch()} /></div>
  if (!q.data) return (
    <div className="container-page py-16"><EmptyState title="We couldn’t open this order" action={<Button asChild><Link to="/track">Track with order number & mobile</Link></Button>}>
      <p>For your privacy, orders open only from the link on the device you ordered from, or after signing in. You can also track it with your order number and mobile number.</p></EmptyState></div>
  )

  const { order: o, items, history } = q.data
  const shareLink = `${window.location.origin}/order/${o.order_number}${token ? `?t=${token}` : ''}`

  return (
    <div className="container-page max-w-4xl py-10 md:py-16">
      {justPlaced && (
        <div className="mb-12 text-center rise-in">
          <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden />
          <h1 className="mt-4 text-4xl text-wine-900 md:text-5xl">Thank you, {o.customer_name.split(' ')[0]}!</h1>
          <Ornament className="mx-auto mt-3" />
          <p className="mt-4 text-lg text-ink-muted">Your order <strong className="text-ink">{o.order_number}</strong> has been placed.
            {o.payment_method === 'upi_manual' ? ' Please complete the UPI payment below.' : ' We’ll confirm it shortly.'}</p>
        </div>
      )}
      {!justPlaced && <h1 className="mb-8 text-4xl text-wine-900">Order {o.order_number}</h1>}

      {token && (
        <div className="mb-8 border border-gold/50 bg-[#fbf5e8] p-4 text-sm">
          <p className="font-medium">Save this private link to check your order any time:</p>
          <div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1">{shareLink}</code>
            <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard.writeText(shareLink); toast.success('Link copied') }}><Copy className="size-4" aria-hidden />Copy</Button></div>
          <p className="mt-2 text-xs text-ink-muted">Anyone with this link can see your order details, so share it carefully. You can also track with your order number and mobile number.</p>
        </div>
      )}

      {o.payment_method === 'upi_manual' && o.status !== 'cancelled' && (
        <section className="mb-10 border border-line p-6" aria-labelledby="pay-h"><h2 id="pay-h" className="mb-4 text-2xl text-wine-900">UPI payment</h2><UpiPanel order={o} token={token} /></section>
      )}

      <div className="grid gap-10 md:grid-cols-[1fr_1fr]">
        <section aria-labelledby="track-h">
          <h2 id="track-h" className="mb-5 text-2xl text-wine-900">Order status</h2>
          <OrderTimeline status={o.status} history={history} pickup={o.delivery_mode === 'pickup'} />
          {o.tracking_number && (
            <div className="mt-6 border border-line p-4 text-sm">
              <p><span className="text-ink-muted">Courier:</span> {o.courier_name ?? '—'}</p>
              <p><span className="text-ink-muted">Tracking no.:</span> {o.tracking_number}</p>
              {o.tracking_url && <a href={o.tracking_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-medium text-wine-700 underline">Track on courier website<ExternalLink className="size-3.5" aria-hidden /></a>}
            </div>
          )}
        </section>
        <section aria-labelledby="items-h">
          <h2 id="items-h" className="mb-5 text-2xl text-wine-900">Items</h2>
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex gap-3 py-3">
                <div className="h-20 w-16 shrink-0 bg-sand">{i.image_path && <img src={catalogueUrl(i.image_path)} alt="" className="h-full w-full object-cover" />}</div>
                <div className="flex-1 text-sm"><p className="font-medium">{i.product_name}</p><p className="text-ink-muted">Size {i.size} · Qty {i.quantity}</p></div>
                <p className="text-sm">{formatINR(i.line_total_paise)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd>{formatINR(o.subtotal_paise)}</dd></div>
            {o.discount_paise > 0 && <div className="flex justify-between"><dt className="text-ink-muted">Discount ({o.coupon_code})</dt><dd>−{formatINR(o.discount_paise)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd>{o.shipping_paise ? formatINR(o.shipping_paise) : 'Free'}</dd></div>
            {o.cod_fee_paise > 0 && <div className="flex justify-between"><dt className="text-ink-muted">COD charge</dt><dd>{formatINR(o.cod_fee_paise)}</dd></div>}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatINR(o.total_paise)}</dd></div>
          </dl>
          <p className="mt-4 text-sm text-ink-muted">Placed on {formatDate(o.created_at)} · {o.payment_method === 'cod' ? 'Cash on Delivery' : o.payment_method === 'upi_manual' ? 'UPI' : 'Pay at boutique'}</p>
          {o.delivery_mode === 'ship' && <p className="mt-2 text-sm"><span className="text-ink-muted">Delivering to:</span> {o.customer_name}, {o.address_line1}{o.address_line2 ? `, ${o.address_line2}` : ''}, {o.city}, {o.state} {o.pincode}</p>}
          <Button variant="secondary" size="sm" className="mt-6 print:hidden" asChild><Link to={`/order/${o.order_number}/invoice${token ? `?t=${token}` : ''}`}><Printer className="size-4" aria-hidden />Printable invoice</Link></Button>
        </section>
      </div>
      <div className="mt-12 flex flex-wrap justify-center gap-3 print:hidden"><Button asChild variant="secondary"><Link to="/shop">Continue shopping</Link></Button></div>
    </div>
  )
}
