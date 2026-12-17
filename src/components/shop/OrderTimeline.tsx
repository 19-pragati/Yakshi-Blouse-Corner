import { Check, Circle, X } from 'lucide-react'
import type { OrderHistoryEntry, OrderStatus } from '@/lib/types'
import { cn, formatDateTime } from '@/lib/format'

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Order placed', payment_pending: 'Waiting for payment', payment_verified: 'Payment verified', confirmed: 'Order confirmed',
  processing: 'Being prepared', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered',
  cancelled: 'Cancelled', return_requested: 'Return requested', returned: 'Returned', exchange_requested: 'Exchange requested',
  refunded: 'Refunded', rto: 'Returned to boutique (undelivered)',
}

const HAPPY_PATH: OrderStatus[] = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered']
const RANK: Partial<Record<OrderStatus, number>> = { placed: 0, payment_pending: 0, payment_verified: 0, confirmed: 1, processing: 1, packed: 2, shipped: 3, out_for_delivery: 4, delivered: 5 }

/** Accessible tracking timeline: an ordered list where each step states its status in text, not only colour. */
export function OrderTimeline({ status, history, pickup }: { status: OrderStatus; history: OrderHistoryEntry[]; pickup?: boolean }) {
  const off = ['cancelled', 'returned', 'refunded', 'rto', 'return_requested', 'exchange_requested'].includes(status)
  const current = RANK[status] ?? -1
  const steps = pickup ? (['placed', 'confirmed', 'packed', 'delivered'] as OrderStatus[]) : HAPPY_PATH
  const when = (s: OrderStatus) => history.filter((h) => h.status === s || (s === 'placed' && h.status === 'payment_pending')).at(-1)?.at

  return (
    <div>
      {off && (
        <p className="mb-6 flex items-center gap-2 border border-line bg-sand p-4 font-medium"><X className="size-5 text-danger" aria-hidden />{STATUS_LABEL[status]}</p>
      )}
      <ol className="relative flex flex-col gap-0">
        {steps.map((s, i) => {
          const done = !off && (RANK[s] ?? 0) <= current
          const isCurrent = !off && (RANK[s] ?? 0) === current
          const label = pickup && s === 'delivered' ? 'Collected' : pickup && s === 'packed' ? 'Ready for pickup' : STATUS_LABEL[s]
          return (
            <li key={s} className="relative flex gap-4 pb-8 last:pb-0" aria-current={isCurrent ? 'step' : undefined}>
              {i < steps.length - 1 && <span className={cn('absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5', done && (RANK[steps[i + 1]] ?? 0) <= current ? 'bg-wine-700' : 'bg-line')} aria-hidden />}
              <span className={cn('relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2', done ? 'border-wine-700 bg-wine-700 text-ivory' : 'border-line bg-ivory text-ink-muted')}>
                {done ? <Check className="size-4" aria-hidden /> : <Circle className="size-2 fill-current" aria-hidden />}
              </span>
              <div className="pt-1">
                <p className={cn('font-medium', !done && 'text-ink-muted')}>{label}<span className="sr-only">{done ? (isCurrent ? ' — current step' : ' — completed') : ' — not yet'}</span></p>
                {done && when(s) && <p className="text-sm text-ink-muted">{formatDateTime(when(s))}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      {history.length > 0 && (
        <details className="mt-6 text-sm">
          <summary className="cursor-pointer font-medium text-wine-700">Full history</summary>
          <ul className="mt-3 flex flex-col gap-2">
            {history.map((h, i) => <li key={i} className="flex flex-wrap gap-x-3"><span className="text-ink-muted">{formatDateTime(h.at)}</span><span>{STATUS_LABEL[h.status]}{h.note && h.note !== 'Order placed' ? ` — ${h.note}` : ''}</span></li>)}
          </ul>
        </details>
      )}
    </div>
  )
}
