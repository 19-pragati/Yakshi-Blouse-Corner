# Test results — updated 18 Dec 2026

## Frontend refinement run (18 Dec)
- Vitest: **11/11** (search parsing, safe page text, colour matching)
- Playwright + axe (Chrome; desktop 1440 px and Pixel 7): **38 passed**, 10 skipped (desktop-only checks on mobile)
  - axe WCAG 2.2 AA: no serious/critical issues on home, shop, product, track, account, contact, admin login, photo search, visit, try-on. Found and fixed during this run: search-bar label mismatch, unlabeled file inputs, a non-focusable scrolling strip.
  - No horizontal overflow on home, shop, product, photo search and visit at 320, 375, 390, 768, 1024, 1440 and 1920 px (found and fixed overflow on product and visit pages at 320 px).
  - Quick view (size required, then adds), mega menu by keyboard (Enter opens, Escape closes), photo search ranking by colour, pausable hero slideshow, temporary-photo labels.


## Database security & checkout (live Supabase project, all data rolled back)
`supabase/tests/security_checks.sql` — **17/17 passed**
- Visitors cannot read orders or product costs, cannot add products, cannot change order status
- Client-sent price ignored: server total 204700 paise = 189900 + 9900 shipping + 4900 COD ✔
- Duplicate submit returns the same order ✔ · overselling blocked ✔ · wrong guest token returns nothing ✔
- Customer cannot make themselves owner ✔, cannot edit prices ✔, cannot see costs ✔, cannot see another customer’s orders ✔
- Product manager can edit prices but cannot set stock directly; `adjust_stock` logs the change ✔; cannot see orders ✔
- `preview_order` with 10% coupon + free-shipping threshold + COD: 300000 − 30000 + 0 + 4900 = 274900 ✔, no order or stock change persisted ✔

## Unit tests (Vitest) — 7/7 passed
Search parsing (English, Hinglish, Devanagari, price ranges) and safe page-text conversion (script injection blocked).

## Browser tests (Playwright + axe-core, Chrome, desktop 1440px and Pixel 7) — 18 passed, 2 skipped (desktop-only)
- axe WCAG 2.0/2.1/2.2 A+AA: **no serious or critical violations** on home, shop, product, track, account, contact, admin login (both viewports). One issue found and fixed (logo link’s accessible name).
- Keyboard-only: choose size → add to bag → open bag → checkout ✔
- Checkout validation, server totals shown before ordering, confirmation page ✔
- Natural-language search understood ✔

These browser tests use a **mocked** Supabase API with test images, because the build workspace cannot reach supabase.co. They verify the interface, not the live data path; the live path is covered by the SQL checks above.

## Not yet tested
Admin screens in a browser, real photo upload to Storage, real sign-up emails, voice search on real devices, screen-reader walkthrough (NVDA/VoiceOver), Lighthouse/Core Web Vitals on the deployed site. Responsive widths other than 1440 px and Pixel 7.
