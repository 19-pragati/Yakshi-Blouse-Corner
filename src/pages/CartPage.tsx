import { Link, useNavigate } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { useCart } from '@/lib/cart'
import { usePrefs } from '@/lib/preferences'
import { formatINR } from '@/lib/format'
import { useMeta } from '@/hooks/useMeta'
import { useProductRail } from '@/lib/queries'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/misc'
import { CartLineRow } from '@/components/layout/CartDrawer'
import { ProductGrid } from '@/components/shop/ProductCard'

export default function CartPage() {
  const { active, saved, subtotalPaise, count } = useCart()
  const { t } = usePrefs()
  const navigate = useNavigate()
  const suggestions = useProductRail('new', undefined, 4)
  useMeta({ title: t('yourBag'), noindex: true })
  return (
    <div className="container-page py-10 md:py-14">
      <h1 className="text-4xl text-wine-900 md:text-5xl">{t('yourBag')}{count ? ` (${count})` : ''}</h1>
      {active.length === 0 ? (
        <div className="mt-10"><EmptyState icon={<ShoppingBag className="size-7" aria-hidden />} title={t('emptyBag')} action={<Button asChild><Link to="/shop">{t('continueShopping')}</Link></Button>}>
          <p>{saved.length ? 'You have items saved for later below.' : 'Your next favourite blouse is waiting.'}</p></EmptyState></div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
          <ul className="divide-y divide-line border-y border-line">{active.map((l) => <CartLineRow key={l.variantId} line={l} />)}</ul>
          <aside className="h-fit border border-line bg-white/60 p-6 lg:sticky lg:top-28" aria-label="Bag summary">
            <div className="flex items-baseline justify-between"><span className="text-ink-muted">{t('subtotal')}</span><span className="text-2xl font-semibold">{formatINR(subtotalPaise)}</span></div>
            <p className="mt-2 text-sm text-ink-muted">Shipping, any COD charge and coupons are calculated at checkout — you’ll see the full total before placing your order.</p>
            <Button size="lg" className="mt-6 w-full" onClick={() => navigate('/checkout')}>{t('checkout')}</Button>
            <Button variant="link" className="mt-3 w-full" asChild><Link to="/shop">{t('continueShopping')}</Link></Button>
          </aside>
        </div>
      )}
      {saved.length > 0 && (
        <section className="mt-14" aria-labelledby="saved-h"><h2 id="saved-h" className="text-3xl text-wine-900">Saved for later</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">{saved.map((l) => <CartLineRow key={l.variantId} line={l} />)}</ul></section>
      )}
      {(suggestions.data?.length ?? 0) > 0 && (
        <section className="mt-20" aria-labelledby="sugg-h"><h2 id="sugg-h" className="mb-8 text-3xl text-wine-900">You might also like</h2><ProductGrid products={suggestions.data} /></section>
      )}
    </div>
  )
}
