import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'
import { track } from './analytics'

export interface CartLine {
  variantId: string
  productId: string
  slug: string
  name: string
  size: string
  colour: string | null
  image: string | null
  /** Display price only. The server recalculates every price when the order is placed. */
  unitPricePaise: number
  quantity: number
  maxQuantity: number
  savedForLater?: boolean
}

interface CartCtx {
  lines: CartLine[]
  active: CartLine[]
  saved: CartLine[]
  count: number
  subtotalPaise: number
  drawerOpen: boolean
  setDrawerOpen: (v: boolean) => void
  add: (line: Omit<CartLine, 'quantity'>, qty?: number) => void
  setQuantity: (variantId: string, qty: number) => void
  remove: (variantId: string) => void
  toggleSaved: (variantId: string) => void
  clearActive: () => void
  wishlist: Set<string>
  toggleWishlist: (productId: string) => Promise<boolean>
}

const CART_KEY = 'ybc.cart.v1'
const WISH_KEY = 'ybc.wishlist.v1'
const Ctx = createContext<CartCtx | null>(null)

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T } catch { return fallback }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [lines, setLines] = useState<CartLine[]>(() => read(CART_KEY, []))
  const [wishlist, setWishlist] = useState<Set<string>>(() => new Set(read<string[]>(WISH_KEY, [])))
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(lines)) } catch { /* ignore */ } }, [lines])
  useEffect(() => { try { localStorage.setItem(WISH_KEY, JSON.stringify([...wishlist])) } catch { /* ignore */ } }, [wishlist])

  // Keep the cart in sync across tabs.
  useEffect(() => {
    const fn = (e: StorageEvent) => { if (e.key === CART_KEY) setLines(read(CART_KEY, [])) }
    window.addEventListener('storage', fn)
    return () => window.removeEventListener('storage', fn)
  }, [])

  // After sign-in: merge the guest wishlist into the account, then load the saved one.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    ;(async () => {
      const local = [...read<string[]>(WISH_KEY, [])]
      if (local.length) {
        await supabase.from('wishlist_items').upsert(local.map((product_id) => ({ user_id: user.id, product_id })), { onConflict: 'user_id,product_id', ignoreDuplicates: true })
      }
      const { data } = await supabase.from('wishlist_items').select('product_id')
      if (!cancelled && data) setWishlist(new Set(data.map((d) => d.product_id as string)))
    })()
    return () => { cancelled = true }
  }, [user])

  const add = useCallback((line: Omit<CartLine, 'quantity'>, qty = 1) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.variantId === line.variantId)
      if (existing) {
        return prev.map((l) => l.variantId === line.variantId
          ? { ...l, ...line, savedForLater: false, quantity: Math.min(l.quantity + qty, line.maxQuantity) } : l)
      }
      return [...prev, { ...line, quantity: Math.min(qty, line.maxQuantity) }]
    })
    track('cart_add', { productId: line.productId })
  }, [])

  const setQuantity = useCallback((variantId: string, qty: number) => {
    setLines((prev) => prev.map((l) => l.variantId === variantId ? { ...l, quantity: Math.max(1, Math.min(qty, l.maxQuantity)) } : l))
  }, [])
  const remove = useCallback((variantId: string) => setLines((prev) => prev.filter((l) => l.variantId !== variantId)), [])
  const toggleSaved = useCallback((variantId: string) => setLines((prev) => prev.map((l) => l.variantId === variantId ? { ...l, savedForLater: !l.savedForLater } : l)), [])
  const clearActive = useCallback(() => setLines((prev) => prev.filter((l) => l.savedForLater)), [])

  const toggleWishlist = useCallback(async (productId: string) => {
    const has = wishlist.has(productId)
    setWishlist((prev) => { const n = new Set(prev); if (has) n.delete(productId); else n.add(productId); return n })
    if (!has) track('wishlist_add', { productId })
    if (user) {
      const q = has
        ? supabase.from('wishlist_items').delete().eq('user_id', user.id).eq('product_id', productId)
        : supabase.from('wishlist_items').insert({ user_id: user.id, product_id: productId })
      const { error } = await q
      if (error) { // roll back on failure
        setWishlist((prev) => { const n = new Set(prev); if (has) n.add(productId); else n.delete(productId); return n })
        throw error
      }
    }
    return !has
  }, [wishlist, user])

  const value = useMemo<CartCtx>(() => {
    const active = lines.filter((l) => !l.savedForLater)
    const saved = lines.filter((l) => l.savedForLater)
    return {
      lines, active, saved,
      count: active.reduce((n, l) => n + l.quantity, 0),
      subtotalPaise: active.reduce((n, l) => n + l.unitPricePaise * l.quantity, 0),
      drawerOpen, setDrawerOpen, add, setQuantity, remove, toggleSaved, clearActive, wishlist, toggleWishlist,
    }
  }, [lines, drawerOpen, add, setQuantity, remove, toggleSaved, clearActive, wishlist, toggleWishlist])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCart() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
