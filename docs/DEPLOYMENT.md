# Putting the shop online (free) — Cloudflare Pages

Claude cannot reach Cloudflare from its workspace, so this one-time setup needs about 10 minutes of clicking by the account owner. After that, every push to GitHub redeploys automatically, and products added in the admin appear instantly without any redeploy.

1. Create a free account at **dash.cloudflare.com** (no card needed).
2. Go to **Workers & Pages → Create → Pages → Connect to Git**, authorise GitHub, choose `19-pragati/yakshi-blouse-corner`.
3. Build settings: Framework preset **Vite** (or React (Vite)) · Build command `npm run build` · Output directory `dist`.
4. **Environment variables** (Production and Preview):
   - `VITE_SUPABASE_URL` = `https://kucgldgvoswqmelkyouk.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_7LF0JWbhB3COHvkUjpXg0A_yJV956FT`
   - `VITE_SITE_URL` = the address Cloudflare gives you, e.g. `https://yakshis-blouse-corner.pages.dev`
   - `NODE_VERSION` = `22`
5. Deploy. Cloudflare serves `index.html` for every page address automatically (single-page app).
6. In **Supabase → Authentication → URL Configuration** set *Site URL* to your Cloudflare address and add `https://YOUR-ADDRESS/**` to *Redirect URLs* (needed for sign-up confirmation and password-reset emails).
7. Optional custom domain: Cloudflare Pages → Custom domains (domain registration is the only paid item, ~₹800–1,200/year). Update `VITE_SITE_URL`, `public/_headers` stays valid.

## Before launch checklist
- [ ] Owner account created and given the `owner` role (see DATABASE.md)
- [ ] Admin → Shop settings: WhatsApp, address, hours, GSTIN (if any), grievance officer
- [ ] Admin → Shop settings → Delivery: at least one delivery zone (otherwise home-delivery checkout refuses orders)
- [ ] Admin → Policies: every page reviewed, [BRACKETS] replaced, published
- [ ] At least a few products published with photo descriptions
- [ ] Supabase Auth emails: the free built-in sender is limited to a few emails per hour — fine for a start; add free SMTP (e.g. Brevo/Resend free tier) in Supabase → Auth → SMTP when sign-ups grow
- [ ] Place one real COD test order, then cancel it from the admin

## Keeping it free and healthy
- Supabase free projects **pause after 7 days with no activity**. Normal shop traffic prevents this; if it pauses, open the Supabase dashboard and press *Restore*.
- Watch usage in Supabase → Settings → Usage (database 500 MB, storage 1 GB, egress 5 GB/month).
- Backups: the free plan has no automatic backups. Monthly, run *Database → Backups → Download* or export orders as CSV from Admin → Orders.
