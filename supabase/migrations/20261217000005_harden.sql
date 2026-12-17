-- 005 hardening: trigger-only functions must not be callable through the API.
-- Remaining SECURITY DEFINER functions exposed to the API are intentional and each checks
-- the caller itself: place_order, quote_shipping, get_order, submit_upi_reference (guest checkout),
-- has_role/is_staff/is_owner (only inspect the caller), admin_* and adjust_stock (role-checked).
revoke execute on function public.audit_row_change() from public, anon, authenticated;
revoke execute on function public.bump_product_view() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_initial_stock() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.set_published_at() from public, anon, authenticated;
