export type ProductStatus = 'draft' | 'published' | 'archived'
export type ImageView = 'front' | 'back' | 'side' | 'detail' | 'other'
export type Padding = 'padded' | 'non_padded' | 'optional'

export interface Category {
  id: string; slug: string; name: string; name_hi: string | null; description: string | null
  image_path: string | null; parent_id: string | null; sort_order: number; is_active: boolean; show_in_nav: boolean
}

export interface Collection {
  id: string; slug: string; name: string; name_hi: string | null; tagline: string | null; description: string | null
  banner_path: string | null; is_featured: boolean; sort_order: number; is_active: boolean
}

export interface ProductImage {
  id: string; product_id: string; storage_path: string; thumb_path: string | null; alt_text: string
  view: ImageView; sort_order: number; is_cover: boolean; is_tryon_asset: boolean
  width: number | null; height: number | null; dominant_hex: string | null
}

export interface Variant {
  id: string; product_id: string; sku: string; size: string; colour_name: string | null; colour_hex: string | null
  price_override_paise: number | null; stock_available: number; stock_reserved: number; stock_damaged: number
  low_stock_threshold: number; sort_order: number; is_active: boolean
}

export interface Product {
  id: string; slug: string; name: string; name_hi: string | null; description: string; status: ProductStatus
  category_id: string | null; price_paise: number; compare_at_paise: number | null
  fabric: string | null; neckline: string | null; back_design: string | null; sleeve_length: string | null
  embroidery: string | null; closure: string | null; padding: Padding | null; occasions: string[]
  colour_family: string | null; tags: string[]; care_instructions: string | null
  is_made_to_order: boolean; made_to_order_days: number | null; returnable: boolean; is_bestseller: boolean
  tryon_enabled: boolean; seo_title: string | null; seo_description: string | null
  rating_avg: number; rating_count: number; view_count: number; published_at: string | null; created_at: string; updated_at: string
  product_images?: ProductImage[]; product_variants?: Variant[]; categories?: Pick<Category, 'id' | 'slug' | 'name' | 'name_hi'> | null
  product_collections?: { collection_id: string }[]
}

export interface Banner {
  id: string; placement: 'hero' | 'promo' | 'collection_strip'; eyebrow: string | null; title: string; title_hi: string | null
  subtitle: string | null; subtitle_hi: string | null; cta_label: string | null; cta_href: string | null
  image_path: string | null; image_alt: string; starts_at: string | null; ends_at: string | null; sort_order: number; is_active: boolean
}

export interface Testimonial { id: string; customer_name: string; city: string | null; quote: string; is_published: boolean; consent_confirmed: boolean; sort_order: number }

export type OrderStatus = 'placed' | 'payment_pending' | 'payment_verified' | 'confirmed' | 'processing' | 'packed' | 'shipped'
  | 'out_for_delivery' | 'delivered' | 'cancelled' | 'return_requested' | 'returned' | 'exchange_requested' | 'refunded' | 'rto'
export type PaymentMethod = 'cod' | 'upi_manual' | 'pickup_pay'
export type PaymentStatus = 'pending' | 'submitted' | 'verified' | 'rejected' | 'collected' | 'refunded'

export interface Order {
  id: string; order_number: string; user_id: string | null; status: OrderStatus; payment_method: PaymentMethod; payment_status: PaymentStatus
  customer_name: string; phone: string; email: string | null; address_line1: string; address_line2: string | null; landmark: string | null
  city: string; district: string | null; state: string; pincode: string; address_type: string; delivery_mode: 'ship' | 'pickup'
  subtotal_paise: number; discount_paise: number; shipping_paise: number; cod_fee_paise: number; total_paise: number
  coupon_code: string | null; customer_note: string | null; upi_txn_ref: string | null; payment_note: string | null
  courier_name: string | null; tracking_number: string | null; tracking_url: string | null
  eta_min_days: number | null; eta_max_days: number | null; created_at: string; updated_at: string
}

export interface OrderItem {
  id: string; order_id: string; product_id: string | null; variant_id: string | null; product_name: string; sku: string
  size: string | null; colour_name: string | null; image_path: string | null; unit_price_paise: number; quantity: number; line_total_paise: number
}

export interface OrderHistoryEntry { status: OrderStatus; note: string | null; at: string }

export interface ShippingQuote {
  valid: boolean; serviceable: boolean; message?: string; rule?: string; shipping_paise?: number; free_above_paise?: number | null
  cod_available?: boolean; cod_fee_paise?: number; eta_min_days?: number; eta_max_days?: number
}

export interface ShippingRule {
  id: string; name: string; states: string[]; pin_prefixes: string[]; base_fee_paise: number; free_above_paise: number | null
  cod_available: boolean; cod_fee_paise: number; eta_min_days: number; eta_max_days: number; priority: number; is_active: boolean
}

export type StaffRole = 'owner' | 'product_manager' | 'order_manager' | 'support'
