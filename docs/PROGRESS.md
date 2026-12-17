# Project progress — Yakshi's Blouse Corner

Resume point for any future session. Updated 17 Dec 2026.

## Accounts & infrastructure
- GitHub: `19-pragati/yakshi-blouse-corner` (was empty; this is the first code). Commit author set to Pragati Kumari <pragatikumari1905@gmail.com> in the repo's local git config.
- Supabase: project `yakshis-blouse-corner` (ref `kucgldgvoswqmelkyouk`, region ap-south-1 Mumbai, free plan). The `glowease` project was paused (at the owner's request) to free the 2nd free slot.
- Cloudflare Pages: not connected yet (needs the owner to link the GitHub repo once — see docs/DEPLOYMENT.md, to be written).

## Database (applied to the live project)
| # | Migration | Status |
|---|---|---|
| 001 | core: roles, profiles, settings, audit log | applied |
| 002 | catalogue: products, variants, images, stock movements, search | applied |
| 003 | CMS, wishlist, newsletter, analytics events, storage buckets | applied |
| 004 | shipping rules, coupons, orders, place_order, get_order, admin order functions | applied |
| 005 | hardening: trigger functions not callable via API | applied |
| 006 | least-privilege grants (project defaults had granted ALL incl. TRUNCATE) | applied |
| 007 | preview_order (exact totals before placing order) | applied |
| 008 | track_order (order no. + mobile, rate-limited) | applied |
| 009 | admin_save_product (atomic product save) | **NOT applied yet** — the Supabase connector's confirmation prompt timed out twice. Needed before the owner can save products. |
| 010 | staff access by email + PIN-only delivery check fix | **NOT applied yet** (same reason). Needed for Admin → Staff access. |

Security checks: `supabase/tests/security_checks.sql` — 17/17 passed on 17 Dec 2026.

## Feature flags (settings table)
`features.custom_stitching`, `features.appointments`, `features.photo_search`, `features.tryon` are **false** until those modules are built, so the shop never shows links to unfinished features.

## Built (type-checks, builds, tests in docs/TEST_RESULTS.md)
Storefront: home, shop/filters/search (text + voice), product page, cart drawer + page, wishlist, checkout (COD / manual UPI / boutique pickup), order page with UPI QR + UTR submission, tracking, receipt/invoice, account (sign in/up/reset, orders, profile, deletion request), CMS pages, FAQ, contact, collections, 404.
Admin: dashboard, products list + editor (phone photos, WebP compression, sizes/stock, publish/draft/archive, duplicate), orders (views, CSV export, status + tracking, UPI verification), stock (reasoned adjustments + history), categories & collections, homepage banners (scheduled), policy pages (simple-text editor + preview; 7 templates seeded as unpublished drafts), settings (contact, hours, legal, payments, delivery zones, homepage text), staff access.
Infra: CI workflow (.github/workflows/ci.yml), Cloudflare `_headers` (CSP etc.), robots.txt, manifest.

## Frontend refinement (18 Dec 2026)
- Editorial hero carousel (3 slides, pausable) using temporary Pexels photos; owner banners replace them automatically.
- Two-tier header: visible search bar with voice + photo search, language switch, labelled icons with tooltips, accessible mega menu (Shop) and Collections dropdown; mobile bottom navigation (Home, Search, Wishlist, Bag, Account).
- Homepage: trust strip, photographic category bento, New arrivals rail, Trending, Bridal feature, Bestsellers rail, “Shop your way” (photo search, voice, try-on soon, visit), shop by colour, custom stitching, story with Instagram/WhatsApp, genuine testimonials only.
- Product cards: hover front→back, Quick add sizes, Quick view dialog, touch “+” button, data-based New/Bestseller/discount badges (max two).
- New pages: Search by photo (colour matching in the browser, photo never uploaded), Visit Boutique & Try (request sent via WhatsApp), Virtual Try-On (honest “coming soon”).
- Admin: Shop settings → Homepage → “Homepage pictures” lets the owner replace all 16 homepage photo spots.
- `features.photo_search` turned on.

## Known gaps in built parts
- Photo cropping in the admin (rotate works; crop not yet).
- Unpublished owner-uploaded images that are removed before saving stay in Storage (small orphan files).
- Unpaid UPI orders do not expire automatically yet; cancel from admin to release stock.
- Initial JS ≈ 265 KB gzipped (React, Supabase, Motion) — fine on 4G, worth trimming for 2G/3G.
- Order emails/notifications: none yet (WhatsApp buttons in admin instead).

## Not started
Custom stitching request workflow, appointment booking calendar, CLIP-based photo search (current version matches colour only), virtual try-on, returns/exchanges workflow, reviews, coupons admin UI, expenses, analytics dashboards, support tickets, Cloudflare deployment, CI.

## Owner must review before launch
- Hindi UI strings (src/i18n/dictionary.ts) — machine-quality, need a native-speaker check.
- Homepage story text (Admin → Settings).
- All policy pages (shipping, returns, refunds, privacy, terms, grievance officer) — none are published yet.
- Real business details: WhatsApp, phone, address, GSTIN (if registered), UPI ID.
