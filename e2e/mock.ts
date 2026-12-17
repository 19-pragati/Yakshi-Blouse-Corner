import type { Page, Route } from '@playwright/test'

// TEST FIXTURES ONLY — fake catalogue used to exercise the UI without touching the real database.
const colours = [['Maroon', '#6b1d2a'], ['Emerald', '#1f5f4a'], ['Royal blue', '#24427a'], ['Rose', '#c9707f'], ['Mustard', '#c49a2c'], ['Black', '#1c1917'], ['Ivory', '#efe6d4'], ['Wine', '#722f37']]
const names = ['Zardozi Bridal Blouse', 'Mirror-work Festive Blouse', 'Raw Silk Boat-neck Blouse', 'Velvet Sweetheart Blouse', 'Banarasi Brocade Blouse', 'Sequin Party Blouse', 'Chanderi Everyday Blouse', 'Aari-work Keyhole Blouse']

export const products = names.map((name, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`, slug: name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''), name, name_hi: null,
  description: 'Hand-finished blouse with a lined bodice and generous seam allowance for alterations. (Test fixture.)', status: 'published', category_id: null,
  price_paise: [489900, 249900, 189900, 329900, 279900, 219900, 129900, 359900][i], compare_at_paise: i % 3 === 0 ? 589900 : null,
  fabric: ['Silk', 'Georgette', 'Raw silk', 'Velvet', 'Brocade', 'Net', 'Chanderi', 'Silk'][i], neckline: ['Sweetheart', 'V neck', 'Boat neck', 'Sweetheart', 'High neck', 'Halter', 'Round neck', 'Square neck'][i],
  back_design: 'Keyhole', sleeve_length: 'Elbow length', embroidery: 'Zardozi', closure: 'Back hooks', padding: 'padded', occasions: [['bridal'], ['festive'], ['festive'], ['party'], ['festive', 'bridal'], ['party'], ['everyday'], ['bridal']][i],
  colour_family: colours[i][0], tags: [], care_instructions: 'Dry clean only.', is_made_to_order: i === 7, made_to_order_days: i === 7 ? 14 : null, returnable: true, is_bestseller: i < 4,
  tryon_enabled: false, seo_title: null, seo_description: null, rating_avg: 0, rating_count: 0, view_count: 0, published_at: new Date(Date.now() - i * 864e5).toISOString(),
  created_at: '', updated_at: '', categories: null, product_collections: [],
  product_images: [
    { id: `img-${i}-f`, product_id: '', storage_path: `products/t/${i}-front.webp`, thumb_path: null, alt_text: `${name}, front view`, view: 'front', sort_order: 0, is_cover: true, is_tryon_asset: false, width: 600, height: 800, dominant_hex: colours[i][1] },
    { id: `img-${i}-b`, product_id: '', storage_path: `products/t/${i}-back.webp`, thumb_path: null, alt_text: `${name}, back view`, view: 'back', sort_order: 1, is_cover: false, is_tryon_asset: false, width: 600, height: 800, dominant_hex: colours[i][1] },
  ],
  product_variants: ['34', '36', '38', '40'].map((size, n) => ({ id: `var-${i}-${size}`, product_id: '', sku: `YBC-T${i}-${size}`, size, colour_name: colours[i][0], colour_hex: colours[i][1], price_override_paise: null, stock_available: n === 3 ? 0 : 3 - (i % 2), stock_reserved: 0, stock_damaged: 0, low_stock_threshold: 1, sort_order: n, is_active: true })),
}))

function blouseSvg(hex: string, back: boolean) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#efe4d2"/><rect x="40" y="40" width="520" height="720" fill="none" stroke="#c5a059" stroke-width="2"/>
  <g transform="translate(170 220)"><path d="M70 30 C 40 34, 18 48, 0 92 L 22 170 L 52 158 L 60 128 L 66 250 C 110 264, 150 264, 194 250 L 200 128 L 208 158 L 238 170 L 260 92 C 242 48, 220 34, 190 30 C 178 ${back ? 120 : 60}, 160 ${back ? 150 : 86}, 130 ${back ? 160 : 92} C 100 ${back ? 150 : 86}, 82 ${back ? 120 : 60}, 70 30 Z" fill="${hex}" stroke="#c5a059" stroke-width="3"/>
  <path d="M74 38 C 86 66, 104 86, 130 98 C 156 86, 174 66, 186 38" fill="none" stroke="#e8c59a" stroke-width="4" stroke-dasharray="2 6"/></g>
  <text x="300" y="720" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#7a5a1f">TEST IMAGE · ${back ? 'BACK' : 'FRONT'}</text></svg>`
}

const settings = [
  ['store.name', "Yakshi's Blouse Corner"], ['store.tagline', 'Designer blouses, crafted to be remembered'], ['store.whatsapp', '9800000000'],
  ['store.announcement', 'Home delivery across India · Cash on Delivery available'], ['payments.cod_enabled', true], ['payments.upi_enabled', true],
  ['payments.upi_id', 'test@upi'], ['checkout.max_qty_per_item', 5], ['features.custom_stitching', false], ['features.appointments', false], ['features.photo_search', true],
  ['home.story_title', 'A blouse that completes the saree'], ['home.story_body', 'Test story text.'],
].map(([key, value]) => ({ key, value }))

export async function mockSupabase(page: Page) {
  await page.route(/supabase\.co\//, async (route: Route) => {
    const url = new URL(route.request().url())
    const p = url.pathname
    const json = (body: unknown, headers: Record<string, string> = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': '0-7/8', ...headers }, body: JSON.stringify(body) })
    if (p.includes('/storage/v1/object/public/catalogue/')) {
      const m = p.match(/(\d)-(front|back)/)
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: blouseSvg(colours[Number(m?.[1] ?? 0)][1], m?.[2] === 'back') })
    }
    if (p.endsWith('/rest/v1/settings')) return json(settings)
    if (p.endsWith('/rest/v1/products')) {
      const slug = url.searchParams.get('slug')?.replace('eq.', '')
      const accept = route.request().headers()['accept'] ?? ''
      if (slug) { const prod = products.find((x) => x.slug === slug) ?? null; return json(accept.includes('vnd.pgrst.object') ? prod : prod ? [prod] : []) }
      return json(products)
    }
    if (p.includes('/rpc/search_products')) return json(products.slice(0, 3).map((x, i) => ({ id: x.id, rank: 1 - i / 10 })))
    if (p.includes('/rpc/suggest_products')) return json(products.slice(0, 3).map((x) => ({ id: x.id, name: x.name, slug: x.slug })))
    if (p.includes('/rpc/quote_shipping')) return json({ valid: true, serviceable: true, shipping_paise: 9900, free_above_paise: 299900, cod_available: true, cod_fee_paise: 4900, eta_min_days: 3, eta_max_days: 7 })
    if (p.includes('/rpc/preview_order')) return json({ subtotal_paise: 249900, discount_paise: 0, shipping_paise: 9900, cod_fee_paise: 4900, total_paise: 264700, eta_min_days: 3, eta_max_days: 7, coupon_code: null })
    if (p.includes('/rpc/place_order')) return json({ order_id: 'o1', order_number: 'YBC2612-1001', guest_token: 'testtoken', total_paise: 264700, duplicate: false })
    if (p.includes('/rpc/get_order')) return json({ order: { id: 'o1', order_number: 'YBC2612-1001', status: 'placed', payment_method: 'cod', payment_status: 'pending', customer_name: 'Test Buyer', phone: '9876543210', email: null, address_line1: '12 Test Lane', address_line2: null, landmark: null, city: 'Kolkata', district: null, state: 'West Bengal', pincode: '700001', address_type: 'home', delivery_mode: 'ship', subtotal_paise: 249900, discount_paise: 0, shipping_paise: 9900, cod_fee_paise: 4900, total_paise: 264700, coupon_code: null, created_at: new Date().toISOString(), tracking_number: null }, items: [{ id: 'i1', product_name: products[1].name, size: '36', quantity: 1, sku: 'YBC-T1-36', unit_price_paise: 249900, line_total_paise: 249900, image_path: 'products/t/1-front.webp' }], history: [{ status: 'placed', note: 'Order placed', at: new Date().toISOString() }] })
    if (p.includes('/rest/v1/analytics_events')) return route.fulfill({ status: 201, body: '' })
    if (p.includes('/auth/v1/')) return json({})
    return json([]) // categories, collections, banners, testimonials, cms_pages, faqs …
  })
}
