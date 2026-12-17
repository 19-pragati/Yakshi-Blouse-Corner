# Database

Supabase project `kucgldgvoswqmelkyouk` (ap-south-1). Migrations: `supabase/migrations/` (apply in filename order). Money is always integer **paise**.

## Tables
| Group | Tables |
|---|---|
| People & access | `profiles`, `staff_roles` |
| Configuration | `settings` (key → JSON, `is_public`), `audit_logs` |
| Catalogue | `categories`, `collections`, `products`, `product_costs` (staff only), `product_collections`, `product_variants` (size/colour/stock), `product_images`, `inventory_movements` |
| Content | `banners`, `testimonials` (must have customer consent to publish), `cms_pages`, `faqs` |
| Shopping | `wishlist_items`, `newsletter_subscribers`, `analytics_events` (no IPs, no photos) |
| Orders | `shipping_rules`, `coupons`, `coupon_redemptions`, `orders`, `order_items`, `order_status_history`, `track_attempts` |

## Server functions (RPC)
| Function | Who | Purpose |
|---|---|---|
| `search_products(q)`, `suggest_products(q)` | anyone | full-text + trigram (typo-tolerant) search |
| `quote_shipping(pin, state, subtotal)` | anyone | serviceability, charge, COD, delivery estimate |
| `preview_order(p)` / `place_order(p)` | anyone | exact totals / create order atomically |
| `get_order(number, token)` | owner of order or staff | full order |
| `track_order(number, mobile)` | anyone, rate-limited | status only |
| `submit_upi_reference(number, token, utr)` | order owner | marks payment *submitted* (not paid) |
| `admin_update_order`, `admin_verify_payment` | order_manager | status, tracking, payment verification (audited) |
| `adjust_stock(variant, delta, reason, note)` | product/order manager | every stock change logged |
| `admin_save_product(p)` | product_manager | save product + photos + sizes in one transaction (**migration 009, pending**) |
| `admin_list_staff`, `admin_set_staff_role` | owner | staff access by email (**migration 010, pending**) |

## Making someone the owner (one-time)
After the owner creates an account on the shop, run in Supabase → SQL editor:
```sql
insert into public.staff_roles (user_id, role)
select id, 'owner' from auth.users where email = 'OWNER_EMAIL_HERE';
```
From then on she manages staff from Admin → Staff access.
