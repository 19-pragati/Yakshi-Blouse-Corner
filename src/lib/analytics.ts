import { supabase, supabaseConfigured } from './supabase'

type EventType = 'product_view' | 'search' | 'search_zero' | 'wishlist_add' | 'cart_add' | 'checkout_start' | 'purchase'
  | 'tryon_start' | 'tryon_add_to_cart' | 'photo_search' | 'voice_search'

// Privacy-conscious: a random id per browser tab session, no IP, no fingerprinting, no third parties.
function sessionId(): string {
  try {
    let id = sessionStorage.getItem('ybc.sid')
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem('ybc.sid', id) }
    return id
  } catch { return 'no-storage' }
}

export function track(event: EventType, data: { productId?: string; term?: string } = {}) {
  if (!supabaseConfigured) return
  // Fire-and-forget; analytics must never break shopping.
  void supabase.from('analytics_events').insert({
    event_type: event,
    product_id: data.productId ?? null,
    term: data.term?.slice(0, 120) ?? null,
    session_id: sessionId(),
  }).then(() => undefined, () => undefined)
}
