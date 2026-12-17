-- 007 preview_order: shows the exact server-calculated totals (prices, shipping, COD fee, coupon)
-- before the customer places the order. It runs place_order inside a sub-transaction and then
-- rolls it back, so the preview and the real order can never disagree and nothing is saved.
create or replace function public.preview_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r jsonb; o record;
  c jsonb := jsonb_build_object('name', 'Preview', 'phone', '9000000000', 'address_line1', 'Preview', 'city', 'Preview', 'state', 'Preview', 'pincode', '110001')
             || coalesce(p->'customer', '{}'::jsonb);
begin
  begin
    r := public.place_order(p || jsonb_build_object('idempotency_key', 'preview-' || gen_random_uuid()::text, 'customer', c));
    select subtotal_paise, discount_paise, shipping_paise, cod_fee_paise, total_paise, eta_min_days, eta_max_days, coupon_code
      into o from public.orders where id = (r->>'order_id')::uuid;
    raise exception using errcode = 'P0099', message = jsonb_build_object(
      'subtotal_paise', o.subtotal_paise, 'discount_paise', o.discount_paise, 'shipping_paise', o.shipping_paise,
      'cod_fee_paise', o.cod_fee_paise, 'total_paise', o.total_paise, 'eta_min_days', o.eta_min_days,
      'eta_max_days', o.eta_max_days, 'coupon_code', o.coupon_code)::text;
  exception when sqlstate 'P0099' then
    return sqlerrm::jsonb;
  end;
end; $$;

revoke execute on function public.preview_order(jsonb) from public;
grant execute on function public.preview_order(jsonb) to anon, authenticated;
