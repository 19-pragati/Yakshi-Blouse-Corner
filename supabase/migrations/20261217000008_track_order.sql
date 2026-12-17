-- 008 track_order: guests who lost their private link can check status with order number + mobile.
-- Returns only status information (no address, no phone, no payment details). Attempts are limited.
create table public.track_attempts (
  id bigint generated always as identity primary key,
  order_number text not null,
  created_at timestamptz not null default now()
);
create index track_attempts_idx on public.track_attempts (order_number, created_at desc);
alter table public.track_attempts enable row level security; -- no policies: only the function writes here

create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if (select count(*) from public.track_attempts where order_number = upper(trim(p_order_number)) and created_at > now() - interval '15 minutes') >= 8 then
    raise exception 'Too many attempts. Please try again in 15 minutes or contact us on WhatsApp.';
  end if;
  insert into public.track_attempts (order_number) values (upper(trim(p_order_number)));
  select * into o from public.orders where order_number = upper(trim(p_order_number)) and phone = regexp_replace(p_phone, '\D', '', 'g');
  if not found then return null; end if;
  return jsonb_build_object(
    'order', jsonb_build_object('order_number', o.order_number, 'status', o.status, 'payment_method', o.payment_method,
      'payment_status', o.payment_status, 'total_paise', o.total_paise, 'created_at', o.created_at, 'delivery_mode', o.delivery_mode,
      'courier_name', o.courier_name, 'tracking_number', o.tracking_number, 'tracking_url', o.tracking_url,
      'eta_min_days', o.eta_min_days, 'eta_max_days', o.eta_max_days, 'limited', true),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('product_name', i.product_name, 'size', i.size, 'quantity', i.quantity, 'image_path', i.image_path)), '[]'::jsonb)
              from public.order_items i where i.order_id = o.id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', h.status, 'note', h.note, 'at', h.created_at) order by h.created_at), '[]'::jsonb)
                from public.order_status_history h where h.order_id = o.id));
end; $$;
revoke execute on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;
