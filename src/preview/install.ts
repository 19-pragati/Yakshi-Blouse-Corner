// PREVIEW BUILD ONLY (VITE_PREVIEW=1). The hosted preview cannot reach the database, so requests to
// Supabase are answered here with clearly-marked sample data. Never included in the production build.
import { setPreviewImage } from '@/lib/supabase'

const colours = [['Maroon', '#6b1d2a'], ['Emerald', '#1f5f4a'], ['Royal blue', '#24427a'], ['Rose', '#c9707f'], ['Mustard', '#c49a2c'], ['Black', '#1c1917'], ['Ivory', '#efe6d4'], ['Wine', '#722f37']]
const names = ['Zardozi Bridal Blouse', 'Mirror-work Festive Blouse', 'Raw Silk Boat-neck Blouse', 'Velvet Sweetheart Blouse', 'Banarasi Brocade Blouse', 'Sequin Party Blouse', 'Chanderi Everyday Blouse', 'Aari-work Keyhole Blouse']
const fabrics = ['Silk', 'Georgette', 'Raw silk', 'Velvet', 'Brocade', 'Net', 'Chanderi', 'Silk']
const occ = [['bridal'], ['festive'], ['festive'], ['party'], ['festive', 'bridal'], ['party'], ['everyday'], ['bridal']]
const prices = [489900, 249900, 189900, 329900, 279900, 219900, 129900, 359900]

const products = names.map((name, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`, slug: name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''), name, name_hi: null,
  description: 'Sample product for this preview. Lined bodice, back hooks and generous seam allowance for alterations.', status: 'published', category_id: null,
  price_paise: prices[i], compare_at_paise: i % 3 === 0 ? prices[i] + 100000 : null, fabric: fabrics[i],
  neckline: ['Sweetheart', 'V neck', 'Boat neck', 'Sweetheart', 'High neck', 'Halter', 'Round neck', 'Square neck'][i], back_design: 'Keyhole', sleeve_length: 'Elbow length',
  embroidery: 'Zardozi', closure: 'Back hooks', padding: 'padded', occasions: occ[i], colour_family: colours[i][0].split(' ').pop(), tags: [], care_instructions: 'Dry clean only.',
  is_made_to_order: i === 7, made_to_order_days: i === 7 ? 14 : null, returnable: true, is_bestseller: i < 4, tryon_enabled: false, seo_title: null, seo_description: null,
  rating_avg: 0, rating_count: 0, view_count: 100 - i, published_at: new Date(Date.now() - i * 4 * 864e5).toISOString(), created_at: '', updated_at: '', categories: null, product_collections: [],
  product_images: ['front', 'back'].map((v, n) => ({ id: `img-${i}-${v}`, product_id: '', storage_path: `products/sample/${i}-${v}.webp`, thumb_path: null, alt_text: `${name}, ${v} view (sample)`, view: v, sort_order: n, is_cover: n === 0, is_tryon_asset: false, width: 600, height: 800, dominant_hex: colours[i][1] })),
  product_variants: ['34', '36', '38', '40'].map((size, n) => ({ id: `var-${i}-${size}`, product_id: '', sku: `YBC-S${i}-${size}`, size, colour_name: colours[i][0], colour_hex: colours[i][1], price_override_paise: null, stock_available: n === 3 ? 0 : 3 - (i % 2), stock_reserved: 0, stock_damaged: 0, low_stock_threshold: 1, sort_order: n, is_active: true })),
}))

function garment(hex: string, back: boolean) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#efe4d2"/><rect x="40" y="40" width="520" height="720" fill="none" stroke="#c5a059" stroke-width="2"/><g transform="translate(170 220)"><path d="M70 30 C 40 34, 18 48, 0 92 L 22 170 L 52 158 L 60 128 L 66 250 C 110 264, 150 264, 194 250 L 200 128 L 208 158 L 238 170 L 260 92 C 242 48, 220 34, 190 30 C 178 ${back ? 120 : 60}, 160 ${back ? 150 : 86}, 130 ${back ? 160 : 92} C 100 ${back ? 150 : 86}, 82 ${back ? 120 : 60}, 70 30 Z" fill="${hex}" stroke="#c5a059" stroke-width="3"/><path d="M74 38 C 86 66, 104 86, 130 98 C 156 86, 174 66, 186 38" fill="none" stroke="#e8c59a" stroke-width="4" stroke-dasharray="2 6"/></g><text x="300" y="720" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#7a5a1f">SAMPLE IMAGE · ${back ? 'BACK' : 'FRONT'}</text></svg>`
}
setPreviewImage((p) => { const m = p.match(/(\d)-(front|back)/); return 'data:image/svg+xml;utf8,' + encodeURIComponent(garment(colours[Number(m?.[1] ?? 0)][1], m?.[2] === 'back')) })

const settings = Object.entries({
  'store.name': "Yakshi's Blouse Corner", 'store.tagline': 'Designer blouses, crafted to be remembered', 'store.whatsapp': null,
  'store.announcement': 'Preview with sample data · Home delivery across India · Cash on Delivery', 'payments.cod_enabled': true, 'payments.upi_enabled': false,
  'checkout.max_qty_per_item': 5, 'features.custom_stitching': false, 'features.appointments': false, 'features.photo_search': true,
  'home.story_title': 'A blouse that completes the saree',
  'home.story_body': 'At Yakshi’s Blouse Corner we believe the blouse is where a saree finds its personality. We choose every design for its fabric, finish and fit — from hand-embroidered bridal pieces to easy everyday cottons — and deliver them to your door anywhere in India.',
}).map(([key, value]) => ({ key, value }))

const order = { id: 'o1', order_number: 'YBC2612-1001', status: 'placed', payment_method: 'cod', payment_status: 'pending', customer_name: 'Sample Customer', phone: '9876543210', email: null, address_line1: '12 Sample Lane', address_line2: null, landmark: null, city: 'Kolkata', district: null, state: 'West Bengal', pincode: '700001', address_type: 'home', delivery_mode: 'ship', subtotal_paise: 249900, discount_paise: 0, shipping_paise: 9900, cod_fee_paise: 4900, total_paise: 264700, coupon_code: null, created_at: new Date().toISOString(), tracking_number: null }

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'content-range': `0-${products.length - 1}/${products.length}` } })
const realFetch = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
  if (!url.hostname.endsWith('supabase.co')) return realFetch(input, init)
  const p = url.pathname
  const accept = new Headers(init?.headers).get('accept') ?? ''
  let body: unknown = {}
  try { body = init?.body ? JSON.parse(String(init.body)) : {} } catch { /* ignore */ }
  if (p.endsWith('/rest/v1/settings')) return json(settings)
  if (p.endsWith('/rest/v1/products')) {
    const slug = url.searchParams.get('slug')?.replace('eq.', '')
    const ids = url.searchParams.get('id')?.match(/in\.\((.*)\)/)?.[1]?.split(',')
    if (slug) { const one = products.find((x) => x.slug === slug) ?? null; return json(accept.includes('vnd.pgrst.object') ? one : one ? [one] : []) }
    let list = products
    if (ids) list = list.filter((x) => ids.includes(x.id))
    const occasion = url.searchParams.get('occasions')?.match(/\{(.*)\}/)?.[1]
    if (occasion) list = list.filter((x) => x.occasions.includes(occasion))
    if (url.searchParams.get('is_bestseller')) list = list.filter((x) => x.is_bestseller)
    return json(list)
  }
  if (p.includes('/rpc/search_products')) return json(products.slice(0, 4).map((x, i) => ({ id: x.id, rank: 1 - i / 10 })))
  if (p.includes('/rpc/suggest_products')) return json(products.filter((x) => x.name.toLowerCase().includes(String((body as { q?: string }).q ?? '').toLowerCase())).slice(0, 6).map((x) => ({ id: x.id, name: x.name, slug: x.slug })))
  if (p.includes('/rpc/quote_shipping')) return json({ valid: true, serviceable: true, shipping_paise: 9900, free_above_paise: 299900, cod_available: true, cod_fee_paise: 4900, eta_min_days: 3, eta_max_days: 7 })
  if (p.includes('/rpc/preview_order')) return json({ subtotal_paise: 249900, discount_paise: 0, shipping_paise: 9900, cod_fee_paise: 4900, total_paise: 264700, eta_min_days: 3, eta_max_days: 7, coupon_code: null })
  if (p.includes('/rpc/place_order')) return json({ order_id: 'o1', order_number: 'YBC2612-1001', guest_token: 'preview', total_paise: 264700, duplicate: false })
  if (p.includes('/rpc/get_order') || p.includes('/rpc/track_order')) return json({ order, items: [{ id: 'i1', product_name: products[1].name, size: '36', quantity: 1, sku: 'YBC-S1-36', unit_price_paise: 249900, line_total_paise: 249900, image_path: 'products/sample/1-front.webp' }], history: [{ status: 'placed', note: 'Order placed', at: new Date().toISOString() }] })
  if (p.includes('/rest/v1/analytics_events') || p.includes('/rest/v1/newsletter_subscribers')) return new Response(null, { status: 201 })
  if (p.includes('/auth/v1/')) return json({ error: 'preview', error_description: 'Sign-in is disabled in this preview.', msg: 'Sign-in is disabled in this preview.' }, 400)
  return json([]) // categories, collections, banners, testimonials, cms pages, faqs…
}
