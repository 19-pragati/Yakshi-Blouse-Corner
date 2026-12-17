import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PackageSearch } from 'lucide-react'
import { supabase, catalogueUrl, friendlyError } from '@/lib/supabase'
import { formatDate, formatINR, isValidIndianMobile, normaliseMobile } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import type { OrderHistoryEntry, OrderStatus } from '@/lib/types'
import { OrderTimeline } from '@/components/shop/OrderTimeline'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/field'

interface Limited { order: { order_number: string; status: OrderStatus; total_paise: number; created_at: string; delivery_mode: 'ship' | 'pickup'; courier_name: string | null; tracking_number: string | null; tracking_url: string | null }; items: { product_name: string; size: string; quantity: number; image_path: string | null }[]; history: OrderHistoryEntry[] }

export default function Track() {
  useMeta({ title: 'Track your order', description: 'Check the status of your Yakshi’s Blouse Corner order.' })
  const [num, setNum] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Limited | null>(null)
  const saved = (() => { try { return Object.keys(JSON.parse(localStorage.getItem('ybc.orders') ?? '{}')) } catch { return [] } })()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setResult(null)
    if (!/^YBC\d{4}-\d+$/i.test(num.trim())) { setError('Order numbers look like YBC2612-1001. You’ll find yours in the confirmation.'); return }
    if (!isValidIndianMobile(phone)) { setError('Please enter the 10-digit mobile number used for the order.'); return }
    setBusy(true)
    const { data, error: err } = await supabase.rpc('track_order', { p_order_number: num.trim().toUpperCase(), p_phone: normaliseMobile(phone) })
    setBusy(false)
    if (err) { setError(friendlyError(err)); return }
    if (!data) { setError('We couldn’t find an order with that number and mobile. Please check both and try again.'); return }
    setResult(data as Limited)
  }

  return (
    <div className="container-page max-w-3xl py-12 md:py-16">
      <PackageSearch className="size-10 text-gold-ink" aria-hidden />
      <h1 className="mt-4 text-4xl text-wine-900 md:text-5xl">Track your order</h1>
      {saved.length > 0 && (
        <div className="mt-6 border border-line bg-sand/50 p-4 text-sm">
          <p className="font-medium">Orders placed on this device</p>
          <ul className="mt-2 flex flex-wrap gap-2">{saved.map((n) => <li key={n}><Link to={`/order/${n}`} className="inline-flex h-10 items-center border border-line bg-ivory px-3 hover:border-wine-700">{n}</Link></li>)}</ul>
        </div>
      )}
      <form onSubmit={submit} noValidate className="mt-8 grid gap-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextField label="Order number" value={num} onChange={(e) => setNum(e.target.value)} placeholder="YBC2612-1001" autoCapitalize="characters" required />
        <TextField label="Mobile number" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel-national" required />
        <Button type="submit" loading={busy} className="h-12">Track</Button>
      </form>
      <div aria-live="polite">
        {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
        {result && (
          <section className="mt-10 grid gap-10 border-t border-line pt-8 md:grid-cols-2" aria-label={`Order ${result.order.order_number}`}>
            <div>
              <h2 className="mb-5 text-2xl text-wine-900">{result.order.order_number}</h2>
              <OrderTimeline status={result.order.status} history={result.history} pickup={result.order.delivery_mode === 'pickup'} />
              {result.order.tracking_number && <p className="mt-6 text-sm">{result.order.courier_name}: {result.order.tracking_number}{result.order.tracking_url && <> · <a className="text-wine-700 underline" href={result.order.tracking_url} target="_blank" rel="noopener noreferrer">courier tracking</a></>}</p>}
            </div>
            <div>
              <ul className="divide-y divide-line">{result.items.map((i, n) => (
                <li key={n} className="flex gap-3 py-3"><div className="h-16 w-12 shrink-0 bg-sand">{i.image_path && <img src={catalogueUrl(i.image_path)} alt="" className="h-full w-full object-cover" />}</div>
                  <div className="text-sm"><p className="font-medium">{i.product_name}</p><p className="text-ink-muted">Size {i.size} · Qty {i.quantity}</p></div></li>))}</ul>
              <p className="mt-3 text-sm text-ink-muted">Placed {formatDate(result.order.created_at)} · Total {formatINR(result.order.total_paise)}</p>
              <p className="mt-3 text-xs text-ink-muted">For privacy, address and payment details are only shown via your private order link or after signing in.</p>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
