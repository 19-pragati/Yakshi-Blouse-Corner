# Architecture

```
Browser (React SPA on Cloudflare Pages, free)
  │  publishable key only — safe to be public
  ▼
Supabase (free plan, Mumbai)
  ├─ Postgres: tables protected by Row Level Security + column-level grants
  ├─ SECURITY DEFINER functions for everything money- or stock-related
  ├─ Auth: email + password (Google sign-in can be enabled later)
  └─ Storage: `catalogue` (public product images), `payment-proofs` & `customer-uploads` (private)
```

## Key decisions
- **The browser is never trusted with money or stock.** Checkout sends only `variant_id + quantity`. `place_order` re-reads prices, locks the size rows (`FOR UPDATE`), checks stock, applies shipping/COD/coupon rules and writes the order in one transaction. `preview_order` runs the same code and rolls back, so the total shown before ordering always matches the real one.
- **No double orders.** Each checkout has an idempotency key; resubmitting returns the first order.
- **Guest orders are private.** Each order gets a random 144-bit token (only its SHA-256 hash is stored). Order numbers alone reveal nothing. A rate-limited `track_order(number, mobile)` shows status only — no address.
- **UPI is never auto-confirmed.** Customers submit a UTR; only an order manager can mark the payment verified after checking their bank app.
- **Staff roles** (`owner`, `product_manager`, `order_manager`, `support`) live in `staff_roles`; customers cannot write there. Every admin write is re-checked in the database, not just hidden in the UI.
- **Least privilege.** This Supabase project shipped with default grants giving `anon`/`authenticated` ALL privileges (including TRUNCATE, which RLS does not cover). Migration 006 revoked them and grants only what each table needs.
- **Product cost** is kept in a separate staff-only table so it can never leak through the public product API.
- **Images** are resized and converted to WebP in the owner’s browser before upload (≈150–300 KB instead of 4–8 MB), with a 480 px thumbnail, to stay inside the 1 GB free storage.
- **Owner-written pages** use a simple text format converted to HTML and then sanitised with DOMPurify — no script injection.
- **Unfinished features are hidden** with `features.*` settings flags rather than shown as placeholders.

## Free-tier budget (checked Dec 2026)
Supabase free: 500 MB database, 1 GB storage, 5 GB egress/month, 50,000 monthly active users, 2 active projects, **pauses after 7 days without activity** (any visit or admin login counts). Cloudflare Pages free: unlimited static bandwidth, 500 builds/month.
Real costs that remain: courier charges, optional domain (~₹800–1,200/yr), optional payment gateway fees (~2%).
