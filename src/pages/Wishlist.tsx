import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { supabase, friendlyError } from '@/lib/supabase'
import { PRODUCT_CARD_SELECT } from '@/lib/queries'
import { useCart } from '@/lib/cart'
import { useAuth } from '@/lib/auth'
import { useMeta } from '@/hooks/useMeta'
import type { Product } from '@/lib/types'
import { ProductGrid } from '@/components/shop/ProductCard'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/misc'

export default function Wishlist() {
  const { wishlist } = useCart()
  const { user } = useAuth()
  const ids = [...wishlist]
  useMeta({ title: 'Your wishlist', noindex: true })
  const q = useQuery({
    queryKey: ['wishlist-products', ids.join()],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select(PRODUCT_CARD_SELECT).in('id', ids).eq('status', 'published')
      if (error) throw error
      return data as unknown as Product[]
    },
  })
  return (
    <div className="container-page py-10 md:py-14">
      <h1 className="text-4xl text-wine-900 md:text-5xl">Your wishlist</h1>
      {!user && ids.length > 0 && <p className="mt-3 text-sm text-ink-muted">Saved on this device. <Link to="/account?next=/wishlist" className="text-wine-700 underline">Sign in</Link> to keep your wishlist on every device.</p>}
      <div className="mt-10">
        {ids.length === 0 ? (
          <EmptyState icon={<Heart className="size-7" aria-hidden />} title="Nothing saved yet" action={<Button asChild><Link to="/shop">Discover blouses</Link></Button>}>
            <p>Tap the heart on any blouse to save it here for later.</p>
          </EmptyState>
        ) : q.isError ? <ErrorState message={friendlyError(q.error)} onRetry={() => q.refetch()} /> : <ProductGrid products={q.data} loading={q.isLoading} skeletons={Math.min(ids.length, 8)} />}
      </div>
    </div>
  )
}
