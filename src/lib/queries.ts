import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'
import type { Banner, Category, Collection, Product, Testimonial } from './types'

export const PRODUCT_CARD_SELECT =
  'id, slug, name, name_hi, price_paise, compare_at_paise, is_made_to_order, is_bestseller, colour_family, fabric, occasions, rating_avg, rating_count, published_at, tryon_enabled, ' +
  'product_images(id, storage_path, thumb_path, alt_text, view, sort_order, is_cover, dominant_hex), product_variants(id, size, colour_name, colour_hex, stock_available, is_active, price_override_paise)'

export type StoreSettings = Record<string, unknown> & {
  'store.name'?: string; 'store.tagline'?: string; 'store.whatsapp'?: string | null; 'store.phone'?: string | null
  'store.email'?: string | null; 'store.address'?: string | null; 'store.map_url'?: string | null; 'store.instagram'?: string | null
  'store.hours'?: { day: string; open: string; close: string; closed?: boolean }[]; 'store.announcement'?: string | null
  'store.gstin'?: string | null; 'store.grievance_officer'?: string | null
  'payments.cod_enabled'?: boolean; 'payments.upi_enabled'?: boolean; 'payments.upi_id'?: string | null; 'payments.upi_payee_name'?: string | null
  'checkout.max_qty_per_item'?: number; 'features.custom_stitching'?: boolean; 'features.appointments'?: boolean
}

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('settings').select('key, value')
      if (error) throw error
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as StoreSettings
    },
  })
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*').eq('is_active', true).order('sort_order').order('name')
      if (error) throw error
      return data as Category[]
    },
  })
}

export function useCollections() {
  return useQuery({
    queryKey: ['collections'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('collections').select('*').eq('is_active', true).order('sort_order').order('name')
      if (error) throw error
      return data as Collection[]
    },
  })
}

export function useBanners(placement: Banner['placement'] = 'hero') {
  return useQuery({
    queryKey: ['banners', placement],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('banners').select('*').eq('placement', placement).eq('is_active', true).order('sort_order')
      if (error) throw error
      return data as Banner[]
    },
  })
}

export function useTestimonials() {
  return useQuery({
    queryKey: ['testimonials'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('testimonials').select('*').eq('is_published', true).order('sort_order').limit(6)
      if (error) throw error
      return data as Testimonial[]
    },
  })
}

export function useProductRail(kind: 'new' | 'bestseller' | 'collection', collectionId?: string, limit = 8) {
  return useQuery({
    queryKey: ['rail', kind, collectionId, limit],
    staleTime: 60_000,
    enabled: kind !== 'collection' || Boolean(collectionId),
    queryFn: async () => {
      let q = supabase.from('products').select(PRODUCT_CARD_SELECT + (kind === 'collection' ? ', product_collections!inner(collection_id)' : ''))
        .eq('status', 'published').limit(limit)
      if (kind === 'bestseller') q = q.eq('is_bestseller', true)
      if (kind === 'collection' && collectionId) q = q.eq('product_collections.collection_id', collectionId)
      q = q.order('published_at', { ascending: false })
      const { data, error } = await q
      if (error) throw error
      return data as unknown as Product[]
    },
  })
}

/** Cover image first, then by sort order. */
export function sortedImages(p: Pick<Product, 'product_images'>) {
  return [...(p.product_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)
}

export function stockState(p: Pick<Product, 'product_variants' | 'is_made_to_order'>): 'in' | 'low' | 'out' | 'mto' {
  if (p.is_made_to_order) return 'mto'
  const vs = (p.product_variants ?? []).filter((v) => v.is_active)
  const total = vs.reduce((n, v) => n + v.stock_available, 0)
  if (total <= 0) return 'out'
  if (total <= 2) return 'low'
  return 'in'
}
