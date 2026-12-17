import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useCart, type CartLine } from '@/lib/cart'
import { usePrefs } from '@/lib/preferences'
import { catalogueUrl } from '@/lib/supabase'
import { formatINR } from '@/lib/format'
import { Sheet } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'

export function QuantityStepper({ line, compact }: { line: CartLine; compact?: boolean }) {
  const { setQuantity } = useCart()
  return (
    <div className="inline-flex items-center border border-line" role="group" aria-label={`Quantity for ${line.name}`}>
      <button type="button" className={compact ? 'flex size-9 items-center justify-center hover:bg-sand disabled:opacity-40' : 'flex size-11 items-center justify-center hover:bg-sand disabled:opacity-40'}
        onClick={() => setQuantity(line.variantId, line.quantity - 1)} disabled={line.quantity <= 1} aria-label="Decrease quantity"><Minus className="size-4" aria-hidden /></button>
      <span className="min-w-8 text-center text-sm tabular-nums" aria-live="polite" aria-atomic>{line.quantity}</span>
      <button type="button" className={compact ? 'flex size-9 items-center justify-center hover:bg-sand disabled:opacity-40' : 'flex size-11 items-center justify-center hover:bg-sand disabled:opacity-40'}
        onClick={() => setQuantity(line.variantId, line.quantity + 1)} disabled={line.quantity >= line.maxQuantity}
        aria-label={line.quantity >= line.maxQuantity ? 'Maximum quantity reached' : 'Increase quantity'}><Plus className="size-4" aria-hidden /></button>
    </div>
  )
}

export function CartLineRow({ line, onNavigate }: { line: CartLine; onNavigate?: () => void }) {
  const { remove, toggleSaved } = useCart()
  const { t } = usePrefs()
  return (
    <li className="flex gap-4 py-5">
      <Link to={`/product/${line.slug}`} onClick={onNavigate} className="block h-32 w-24 shrink-0 overflow-hidden bg-sand">
        {line.image ? <img src={catalogueUrl(line.image)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <div className="h-full w-full" />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={`/product/${line.slug}`} onClick={onNavigate} className="font-display text-lg leading-tight text-ink hover:text-wine-700">{line.name}</Link>
        <p className="mt-1 text-sm text-ink-muted">{t('size')}: {line.size}{line.colour ? ` · ${line.colour}` : ''}</p>
        <p className="mt-1 text-sm font-medium">{formatINR(line.unitPricePaise)}</p>
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          {!line.savedForLater && <QuantityStepper line={line} compact />}
          <button type="button" onClick={() => toggleSaved(line.variantId)} className="text-xs font-medium text-wine-700 underline-offset-4 hover:underline">
            {line.savedForLater ? 'Move to bag' : t('saveForLater')}
          </button>
          <button type="button" onClick={() => remove(line.variantId)} className="ml-auto flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-sand hover:text-danger" aria-label={`${t('remove')} ${line.name}`}>
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </li>
  )
}

export function CartDrawer() {
  const { drawerOpen, setDrawerOpen, active, saved, subtotalPaise, count } = useCart()
  const { t } = usePrefs()
  const navigate = useNavigate()
  const close = () => setDrawerOpen(false)
  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen} title={`${t('yourBag')}${count ? ` (${count})` : ''}`}
      footer={active.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between"><span className="text-ink-muted">{t('subtotal')}</span><span className="text-xl font-semibold">{formatINR(subtotalPaise)}</span></div>
          <p className="text-xs text-ink-muted">Shipping and any Cash-on-Delivery charge are shown at checkout before you place the order.</p>
          <Button size="lg" onClick={() => { close(); navigate('/checkout') }}>{t('checkout')}</Button>
          <Button variant="secondary" onClick={() => { close(); navigate('/cart') }}>View bag</Button>
        </div>
      ) : undefined}>
      <div className="px-6">
        {active.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <div className="flex size-16 items-center justify-center rounded-full border border-gold/60 text-wine-700"><ShoppingBag className="size-7" aria-hidden /></div>
            <p className="font-display text-2xl text-wine-900">{t('emptyBag')}</p>
            <p className="text-sm text-ink-muted">Discover blouses crafted for weddings, festivals and every day.</p>
            <Button onClick={() => { close(); navigate('/shop') }}>{t('continueShopping')}</Button>
          </div>
        ) : (
          <ul className="divide-y divide-line">{active.map((l) => <CartLineRow key={l.variantId} line={l} onNavigate={close} />)}</ul>
        )}
        {saved.length > 0 && (
          <section className="border-t border-line pb-6 pt-4" aria-labelledby="saved-h">
            <h3 id="saved-h" className="eyebrow">Saved for later</h3>
            <ul className="divide-y divide-line">{saved.map((l) => <CartLineRow key={l.variantId} line={l} onNavigate={close} />)}</ul>
          </section>
        )}
      </div>
    </Sheet>
  )
}
