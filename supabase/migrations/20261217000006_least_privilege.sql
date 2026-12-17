-- 006 least-privilege table grants.
-- This project's default privileges gave anon/authenticated ALL privileges on new tables
-- (including TRUNCATE, which RLS does not govern). Reset to exactly the grants each migration declares.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, update (full_name, phone, preferred_language, newsletter_opt_in, deletion_requested_at) on public.profiles to authenticated;
grant select, insert, delete on public.staff_roles to authenticated;
grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;
grant select on public.audit_logs to authenticated;
grant select on public.categories, public.collections, public.products, public.product_collections,
  public.product_variants, public.product_images to anon, authenticated;
grant insert, delete on public.categories, public.collections, public.products, public.product_collections,
  public.product_variants, public.product_images, public.product_costs to authenticated;
grant update on public.categories, public.collections, public.product_collections, public.product_images, public.product_costs to authenticated;
grant update (slug, name, name_hi, description, status, category_id, price_paise, compare_at_paise, fabric, neckline,
  back_design, sleeve_length, embroidery, closure, padding, occasions, colour_family, tags, care_instructions,
  is_made_to_order, made_to_order_days, returnable, is_bestseller, tryon_enabled, seo_title, seo_description, published_at)
  on public.products to authenticated;
grant update (sku, size, colour_name, colour_hex, price_override_paise, low_stock_threshold, sort_order, is_active)
  on public.product_variants to authenticated;
grant select on public.product_costs, public.inventory_movements to authenticated;
grant select on public.banners, public.testimonials, public.cms_pages, public.faqs to anon, authenticated;
grant insert, update, delete on public.banners, public.testimonials, public.cms_pages, public.faqs to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;
grant insert (email, consent_text, source) on public.newsletter_subscribers to anon, authenticated;
grant select on public.newsletter_subscribers to authenticated;
grant insert (event_type, product_id, session_id, term) on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;
grant select on public.shipping_rules, public.coupons, public.orders, public.order_items, public.order_status_history, public.coupon_redemptions to authenticated;
grant insert, update, delete on public.shipping_rules, public.coupons to authenticated;
