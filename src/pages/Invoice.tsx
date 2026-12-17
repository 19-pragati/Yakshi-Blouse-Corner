import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useSettings } from '@/lib/queries'
import { formatDate, formatINR } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { Order, OrderItem } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { PageLoader } from '@/components/layout/PageLoader'

export default function Invoice() {
  const { number = '' } = useParams()
  const [params] = useSearchParams()
  const { data: s } = useSettings()
  const token = params.get('t') ?? (() => { try { return JSON.parse(localStorage.getItem('ybc.orders') ?? '{}')[number] ?? null } catch { return null } })()
  useMeta({ title: `Invoice ${number}`, noindex: true })
  const q = useQuery({
    queryKey: ['order', number, token],
    queryFn: async () => { const { data, error } = await supabase.rpc('get_order', { p_order_number: number, p_token: token }); if (error) throw error; return data as { order: Order; items: OrderItem[] } | null },
  })
  if (q.isLoading) return <PageLoader />
  if (!q.data) return <p className="container-page py-16">This invoice can’t be opened from here. Please use your private order link or sign in.</p>
  const { order: o, items } = q.data
  const gstin = s?.['store.gstin'] as string | null
  // Without a GST registration we must not call this a tax invoice.
  const title = gstin ? 'Tax Invoice' : 'Order Receipt'

  return (
    <div className="container-page max-w-3xl py-10 print:max-w-none print:p-0">
      <div className="mb-6 flex justify-end print:hidden"><Button onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print / Save as PDF</Button></div>
      <article className="border border-line bg-white p-8 text-sm print:border-0">
        <header className="flex flex-wrap justify-between gap-6 border-b border-line pb-6">
          <div>
            <p className="font-display text-3xl italic text-wine-800">Yakshi’s Blouse Corner</p>
            {s?.['store.address'] && <p className="mt-1 max-w-xs text-ink-muted">{s['store.address'] as string}</p>}
            {s?.['store.phone'] && <p className="text-ink-muted">Phone: {s['store.phone'] as string}</p>}
            {gstin && <p className="text-ink-muted">GSTIN: {gstin}</p>}
          </div>
          <div className="text-right">
            <h1 className="font-sans text-xl font-semibold uppercase tracking-widest">{title}</h1>
            <p className="mt-1">No. {o.order_number}</p>
            <p>Date: {formatDate(o.created_at)}</p>
          </div>
        </header>
        <section className="grid gap-6 border-b border-line py-6 sm:grid-cols-2">
          <div><h2 className="mb-1 font-sans text-xs font-semibold uppercase tracking-widest text-ink-muted">Billed / shipped to</h2>
            <p>{o.customer_name}</p>{o.delivery_mode === 'ship' ? <p>{o.address_line1}{o.address_line2 ? `, ${o.address_line2}` : ''}<br />{o.city}{o.district ? `, ${o.district}` : ''}, {o.state} – {o.pincode}</p> : <p>Boutique pickup</p>}<p>{o.phone}</p></div>
          <div><h2 className="mb-1 font-sans text-xs font-semibold uppercase tracking-widest text-ink-muted">Payment</h2>
            <p>{o.payment_method === 'cod' ? 'Cash on Delivery' : o.payment_method === 'upi_manual' ? 'UPI' : 'Paid at boutique'} — {o.payment_status}</p></div>
        </section>
        <table className="mt-6 w-full text-left">
          <caption className="sr-only">Items in this order</caption>
          <thead><tr className="border-b border-line text-xs uppercase tracking-widest text-ink-muted"><th scope="col" className="py-2">Item</th><th scope="col">SKU</th><th scope="col" className="text-right">Qty</th><th scope="col" className="text-right">Rate</th><th scope="col" className="text-right">Amount</th></tr></thead>
          <tbody>{items.map((i) => <tr key={i.id} className="border-b border-line"><td className="py-2">{i.product_name} ({i.size})</td><td>{i.sku}</td><td className="text-right">{i.quantity}</td><td className="text-right">{formatINR(i.unit_price_paise, true)}</td><td className="text-right">{formatINR(i.line_total_paise, true)}</td></tr>)}</tbody>
          <tfoot className="text-right">
            <tr><th scope="row" colSpan={4} className="pt-3 font-normal text-ink-muted">Subtotal</th><td className="pt-3">{formatINR(o.subtotal_paise, true)}</td></tr>
            {o.discount_paise > 0 && <tr><th scope="row" colSpan={4} className="font-normal text-ink-muted">Discount</th><td>−{formatINR(o.discount_paise, true)}</td></tr>}
            <tr><th scope="row" colSpan={4} className="font-normal text-ink-muted">Shipping</th><td>{formatINR(o.shipping_paise, true)}</td></tr>
            {o.cod_fee_paise > 0 && <tr><th scope="row" colSpan={4} className="font-normal text-ink-muted">COD charge</th><td>{formatINR(o.cod_fee_paise, true)}</td></tr>}
            <tr className="text-base font-semibold"><th scope="row" colSpan={4} className="pt-2">Total</th><td className="pt-2">{formatINR(o.total_paise, true)}</td></tr>
          </tfoot>
        </table>
        <p className="mt-8 text-xs text-ink-muted">{gstin ? 'Prices are inclusive of applicable GST.' : 'This is an order receipt, not a GST tax invoice.'} Thank you for shopping with us.</p>
      </article>
    </div>
  )
}
