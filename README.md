# Yakshi's Blouse Corner

Online boutique for designer Indian blouses, with home delivery across India and a no-code admin portal for the boutique owner.

**Stack:** React 19 + Vite + TypeScript · Tailwind CSS v4 · shadcn-style components on Radix UI · Lucide icons · Motion · Supabase (Postgres, Auth, Storage) · Cloudflare Pages · Vitest, Playwright, axe-core.

## What works today
| Area | Status |
|---|---|
| Storefront: home, shop with filters/sort/search, product pages, wishlist, bag, account | Built, tested with mocked data |
| Text search (typo-tolerant, Hindi/English keywords, “red bridal under 2000”) | Built |
| Voice search (Web Speech API, English & Hindi, editable text) | Built — Chrome/Edge/Safari only; typing always works |
| Checkout: guest or signed-in, COD, manual UPI with QR, boutique pickup | Built; all prices, stock, shipping and coupons computed on the server |
| Order tracking (private link, or order no. + mobile), printable receipt/invoice | Built |
| Admin: dashboard, products with phone photo upload, stock, orders, UPI verification, categories, banners, settings, delivery zones, policy pages | Built (product saving + staff access need two pending DB migrations — see docs/PROGRESS.md) |
| Custom stitching, appointments, photo search, virtual try-on, reviews, returns workflow, analytics dashboards | **Not built yet** — hidden on the site by feature flags |

See **docs/PROGRESS.md** for the exact state and next steps.

## Documentation
- `docs/PROGRESS.md` — status, pending items, owner to-dos
- `docs/ARCHITECTURE.md` — how the system fits together, security model
- `docs/DATABASE.md` — tables and server functions
- `docs/DEPLOYMENT.md` — putting the site live on Cloudflare Pages (free)
- `docs/ADMIN_MANUAL.md` — plain-language guide for the boutique owner
- `docs/TEST_RESULTS.md` — latest test run

## Developing
```bash
cp .env.example .env.local
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests
npm run e2e          # browser + accessibility tests (Supabase mocked)
npm run build
```
Database changes live in `supabase/migrations/` and are applied in order. Never put the Supabase service-role key in this repository or in any `VITE_` variable.
