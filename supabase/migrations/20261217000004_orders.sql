-- 004 shipping, coupons, orders, server-side checkout
create type public.order_status as enum (
  'placed', 'payment_pending', 'payment_verified', 'confirmed', 'processing', 'packed', 'shipped',
  'out_for_delivery', 'delivered', 'cancelled', 'return_requested', 'returned', 'exchange_requested',
  'refunded', 'rto');
create type public.payment_method as enum ('cod', 'upi_manual', 'pickup_pay');
create type public.payment_status as enum ('pending', 'submitted', 'verified', 'rejected', 'collected', 'refunded');
create type public.coupon_kind as enum ('percent', 'fixed', 'free_shipping');

create table public.shipping_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 80),
  states text[] not null default '{}',       -- empty = any state
  pin_prefixes text[] not null default '{}', -- e.g. {'560','5600'}; empty = any
  base_fee_paise int not null default 0 check (base_fee_paise >= 0),
  free_above_paise int check (free_above_paise is null or free_above_paise > 0),
  cod_available boolean not null default true,
  cod_fee_paise int not null default 0 check (cod_fee_paise >= 0),
  eta_min_days int not null default 3 check (eta_min_days >= 0),
  eta_max_days int not null default 7 check (eta_max_days >= eta_min_days),
  priority int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),
  description text check (char_length(description) <= 200),
  kind public.coupon_kind not null,
  value int not null default 0 check (value >= 0),
  max_discount_paise int check (max_discount_paise is null or max_discount_paise > 0),
  min_order_paise int not null default 0 check (min_order_paise >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit int check (usage_limit is null or usage_limit > 0),
  per_customer_limit int not null default 1 check (per_customer_limit > 0),
  first_order_only boolean not null default false,
  product_ids uuid[] not null default '{}',
  collection_ids uuid[] not null default '{}',
  used_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value between 1 and 90)
);

create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  guest_token_hash text,
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 80),
  status public.order_status not null default 'placed',
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address_line1 text not null check (char_length(address_line1) between 2 and 160),
  address_line2 text check (char_length(address_line2) <= 160),
  landmark text check (char_length(landmark) <= 120),
  city text not null check (char_length(city) between 2 and 80),
  district text check (char_length(district) <= 80),
  state text not null check (char_length(state) between 2 and 60),
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  address_type text not null default 'home' check (address_type in ('home','work','other')),
  delivery_mode text not null default 'ship' check (delivery_mode in ('ship','pickup')),
  subtotal_paise int not null check (subtotal_paise >= 0),
  discount_paise int not null default 0 check (discount_paise >= 0),
  shipping_paise int not null default 0 check (shipping_paise >= 0),
  cod_fee_paise int not null default 0 check (cod_fee_paise >= 0),
  total_paise int not null check (total_paise >= 0),
  coupon_code text,
  customer_note text check (char_length(customer_note) <= 500),
  upi_txn_ref text check (char_length(upi_txn_ref) <= 40),
  payment_proof_path text,
  payment_note text check (char_length(payment_note) <= 300),
  courier_name text check (char_length(courier_name) <= 60),
  tracking_number text check (char_length(tracking_number) <= 60),
  tracking_url text check (tracking_url is null or tracking_url ~ '^https://'),
  eta_min_days int, eta_max_days int,
  stock_restored boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_phone_idx on public.orders (phone, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  sku text not null,
  size text,
  colour_name text,
  image_path text,
  unit_price_paise int not null check (unit_price_paise > 0),
  unit_cost_paise int,
  quantity int not null check (quantity between 1 and 10),
  line_total_paise int not null
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text check (char_length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

create table public.coupon_redemptions (
  id bigint generated always as identity primary key,
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  phone text not null,
  discount_paise int not null,
  created_at timestamptz not null default now()
);
create index coupon_redemptions_coupon_idx on public.coupon_redemptions (coupon_id, phone);

create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- ---------- Shipping quote ----------
create or replace function public.quote_shipping(p_pincode text, p_state text, p_subtotal_paise int)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.shipping_rules;
begin
  if p_pincode is null or p_pincode !~ '^[1-9][0-9]{5}$' then
    return jsonb_build_object('valid', false, 'serviceable', false, 'message', 'Please enter a valid 6-digit PIN code');
  end if;
  select * into r from public.shipping_rules s
  where s.is_active
    and (cardinality(s.pin_prefixes) = 0 or exists (select 1 from unnest(s.pin_prefixes) pp where p_pincode like pp || '%'))
    and (cardinality(s.states) = 0 or coalesce(p_state, '') = any(s.states))
  order by s.priority desc, cardinality(s.pin_prefixes) desc, cardinality(s.states) desc
  limit 1;
  if not found then
    return jsonb_build_object('valid', true, 'serviceable', false,
      'message', 'We do not deliver to this PIN code yet. Please contact us on WhatsApp.');
  end if;
  return jsonb_build_object('valid', true, 'serviceable', true, 'rule', r.name,
    'shipping_paise', case when r.free_above_paise is not null and p_subtotal_paise >= r.free_above_paise then 0 else r.base_fee_paise end,
    'free_above_paise', r.free_above_paise, 'cod_available', r.cod_available, 'cod_fee_paise', r.cod_fee_paise,
    'eta_min_days', r.eta_min_days, 'eta_max_days', r.eta_max_days);
end; $$;

-- ---------- Place order (all prices, stock and discounts computed here) ----------
-- p: { idempotency_key, items:[{variant_id, quantity}], customer:{...}, payment_method, coupon_code, delivery_mode, note }
create or replace function public.place_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_existing public.orders;
  v_order_id uuid := gen_random_uuid();
  v_number text;
  v_token text;
  v_item jsonb;
  v_var record;
  v_qty int;
  v_subtotal int := 0;
  v_discount int := 0;
  v_shipping int := 0;
  v_cod_fee int := 0;
  v_quote jsonb;
  v_coupon public.coupons;
  v_code text := upper(nullif(trim(p->>'coupon_code'), ''));
  v_method public.payment_method := (p->>'payment_method')::public.payment_method;
  v_mode text := coalesce(p->>'delivery_mode', 'ship');
  c jsonb := p->'customer';
  v_eligible int := 0;
  v_count int;
  v_settings jsonb;
begin
  if char_length(coalesce(p->>'idempotency_key','')) < 16 then raise exception 'Missing request id'; end if;
  select * into v_existing from public.orders where idempotency_key = p->>'idempotency_key';
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'duplicate', true);
  end if;

  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'Your bag is empty'; end if;
  if jsonb_array_length(p->'items') > 20 then raise exception 'Too many items in one order'; end if;
  if v_mode not in ('ship','pickup') then raise exception 'Invalid delivery option'; end if;
  -- Basic abuse protection: a phone number can place at most 5 orders per hour.
  if (select count(*) from public.orders o where o.phone = c->>'phone' and o.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many orders in a short time. Please wait a while or contact us on WhatsApp.';
  end if;
  if v_method = 'pickup_pay' and v_mode <> 'pickup' then raise exception 'Pay at boutique is only for pickup'; end if;

  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_settings from public.settings
  where key in ('payments.cod_enabled','payments.upi_enabled','checkout.max_qty_per_item');
  if v_method = 'cod' and coalesce((v_settings->>'payments.cod_enabled')::boolean, true) = false then raise exception 'Cash on Delivery is not available right now'; end if;
  if v_method = 'upi_manual' and coalesce((v_settings->>'payments.upi_enabled')::boolean, false) = false then raise exception 'UPI payment is not available right now'; end if;

  v_number := 'YBC' || to_char(now() at time zone 'Asia/Kolkata', 'YYMM') || '-' || nextval('public.order_number_seq');
  v_token := encode(extensions.gen_random_bytes(18), 'hex');

  insert into public.orders (id, order_number, user_id, guest_token_hash, idempotency_key, status, payment_method, payment_status,
    customer_name, phone, email, address_line1, address_line2, landmark, city, district, state, pincode, address_type,
    delivery_mode, subtotal_paise, total_paise, customer_note)
  values (v_order_id, v_number, v_uid, encode(extensions.digest(v_token, 'sha256'), 'hex'), p->>'idempotency_key',
    case when v_method = 'upi_manual' then 'payment_pending'::public.order_status else 'placed'::public.order_status end, v_method, 'pending',
    trim(c->>'name'), c->>'phone', nullif(lower(trim(c->>'email')), ''), trim(c->>'address_line1'), nullif(trim(c->>'address_line2'), ''),
    nullif(trim(c->>'landmark'), ''), trim(c->>'city'), nullif(trim(c->>'district'), ''), trim(c->>'state'), c->>'pincode',
    coalesce(c->>'address_type', 'home'), v_mode, 0, 0, nullif(trim(p->>'note'), ''));

  for v_item in select * from jsonb_array_elements(p->'items') loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > coalesce((v_settings->>'checkout.max_qty_per_item')::int, 5) then
      raise exception 'Please choose a quantity between 1 and %', coalesce((v_settings->>'checkout.max_qty_per_item')::int, 5);
    end if;
    select v.id, v.sku, v.size, v.colour_name, v.stock_available, v.is_active,
           coalesce(v.price_override_paise, pr.price_paise) as price, pr.id as product_id, pr.name, pr.status,
           pr.is_made_to_order, pc.cost_paise,
           (select i.storage_path from public.product_images i where i.product_id = pr.id order by i.is_cover desc, i.sort_order limit 1) as img
      into v_var
      from public.product_variants v join public.products pr on pr.id = v.product_id
      left join public.product_costs pc on pc.product_id = pr.id
      where v.id = (v_item->>'variant_id')::uuid
      for update of v;
    if not found or v_var.status <> 'published' or not v_var.is_active then
      raise exception 'One of the items is no longer available. Please review your bag.';
    end if;
    if not v_var.is_made_to_order then
      if v_var.stock_available < v_qty then
        raise exception 'Only % left of % (size %). Please update your bag.', v_var.stock_available, v_var.name, v_var.size;
      end if;
      update public.product_variants set stock_available = stock_available - v_qty where id = v_var.id;
      insert into public.inventory_movements (variant_id, delta, reason, order_id, created_by, note)
      values (v_var.id, -v_qty, 'sale', v_order_id, v_uid, v_number);
    end if;
    insert into public.order_items (order_id, product_id, variant_id, product_name, sku, size, colour_name, image_path,
      unit_price_paise, unit_cost_paise, quantity, line_total_paise)
    values (v_order_id, v_var.product_id, v_var.id, v_var.name, v_var.sku, v_var.size, v_var.colour_name, v_var.img,
      v_var.price, v_var.cost_paise, v_qty, v_var.price * v_qty);
    v_subtotal := v_subtotal + v_var.price * v_qty;
  end loop;

  -- shipping
  if v_mode = 'ship' then
    v_quote := public.quote_shipping(c->>'pincode', c->>'state', v_subtotal);
    if not (v_quote->>'serviceable')::boolean then raise exception '%', v_quote->>'message'; end if;
    v_shipping := (v_quote->>'shipping_paise')::int;
    if v_method = 'cod' then
      if not (v_quote->>'cod_available')::boolean then raise exception 'Cash on Delivery is not available for this PIN code'; end if;
      v_cod_fee := (v_quote->>'cod_fee_paise')::int;
    end if;
  end if;

  -- coupon
  if v_code is not null then
    select * into v_coupon from public.coupons where code = v_code for update;
    if not found or not v_coupon.is_active or (v_coupon.starts_at is not null and v_coupon.starts_at > now())
       or (v_coupon.ends_at is not null and v_coupon.ends_at <= now()) then
      raise exception 'This coupon is not valid';
    end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then raise exception 'This coupon has been fully used'; end if;
    select count(*) into v_count from public.coupon_redemptions where coupon_id = v_coupon.id and phone = c->>'phone';
    if v_count >= v_coupon.per_customer_limit then raise exception 'You have already used this coupon'; end if;
    if v_coupon.first_order_only and exists (select 1 from public.orders o where o.phone = c->>'phone' and o.id <> v_order_id and o.status <> 'cancelled') then
      raise exception 'This coupon is for first orders only';
    end if;
    if cardinality(v_coupon.product_ids) > 0 or cardinality(v_coupon.collection_ids) > 0 then
      select coalesce(sum(oi.line_total_paise), 0) into v_eligible from public.order_items oi
      where oi.order_id = v_order_id and (oi.product_id = any(v_coupon.product_ids)
        or exists (select 1 from public.product_collections pc where pc.product_id = oi.product_id and pc.collection_id = any(v_coupon.collection_ids)));
    else v_eligible := v_subtotal; end if;
    if v_subtotal < v_coupon.min_order_paise then
      raise exception 'Add items worth ₹% more to use this coupon', ceil((v_coupon.min_order_paise - v_subtotal) / 100.0);
    end if;
    if v_eligible = 0 then raise exception 'This coupon does not apply to the items in your bag'; end if;
    v_discount := case v_coupon.kind
      when 'percent' then floor(v_eligible * v_coupon.value / 100.0)
      when 'fixed' then least(v_coupon.value, v_eligible)
      else 0 end;
    if v_coupon.max_discount_paise is not null then v_discount := least(v_discount, v_coupon.max_discount_paise); end if;
    if v_coupon.kind = 'free_shipping' then v_shipping := 0; end if;
    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
    insert into public.coupon_redemptions (coupon_id, order_id, user_id, phone, discount_paise)
    values (v_coupon.id, v_order_id, v_uid, c->>'phone', v_discount);
  end if;

  update public.orders set subtotal_paise = v_subtotal, discount_paise = v_discount, shipping_paise = v_shipping,
    cod_fee_paise = v_cod_fee, total_paise = v_subtotal - v_discount + v_shipping + v_cod_fee, coupon_code = v_code,
    eta_min_days = (v_quote->>'eta_min_days')::int, eta_max_days = (v_quote->>'eta_max_days')::int
  where id = v_order_id;

  insert into public.order_status_history (order_id, status, note, created_by)
  values (v_order_id, case when v_method = 'upi_manual' then 'payment_pending'::public.order_status else 'placed'::public.order_status end,
          'Order placed', v_uid);

  return jsonb_build_object('order_id', v_order_id, 'order_number', v_number, 'guest_token', v_token,
    'total_paise', v_subtotal - v_discount + v_shipping + v_cod_fee, 'duplicate', false);
end; $$;

-- ---------- Guest / customer order lookup ----------
create or replace function public.get_order(p_order_number text, p_token text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where order_number = p_order_number;
  if not found then return null; end if;
  if not (
    (o.user_id is not null and o.user_id = (select auth.uid()))
    or (p_token is not null and o.guest_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex'))
    or public.has_role(array['order_manager','support']::public.app_role[])
  ) then return null; end if;
  return jsonb_build_object(
    'order', to_jsonb(o) - 'guest_token_hash' - 'idempotency_key' - 'payment_proof_path',
    'items', (select coalesce(jsonb_agg(to_jsonb(i) - 'unit_cost_paise'), '[]'::jsonb) from public.order_items i where i.order_id = o.id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', h.status, 'note', h.note, 'at', h.created_at) order by h.created_at), '[]'::jsonb)
                from public.order_status_history h where h.order_id = o.id));
end; $$;

-- Customer submits UPI reference (never marks paid — staff verify).
create or replace function public.submit_upi_reference(p_order_number text, p_token text, p_txn_ref text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where order_number = p_order_number for update;
  if not found or not ((o.user_id is not null and o.user_id = (select auth.uid()))
     or (p_token is not null and o.guest_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex'))) then
    raise exception 'Order not found';
  end if;
  if o.payment_method <> 'upi_manual' or o.payment_status not in ('pending','rejected') then
    raise exception 'Payment details cannot be changed for this order';
  end if;
  if p_txn_ref !~ '^[A-Za-z0-9]{6,40}$' then raise exception 'Please enter the UPI transaction ID (UTR) exactly as shown in your payment app'; end if;
  update public.orders set upi_txn_ref = p_txn_ref, payment_status = 'submitted' where id = o.id;
  insert into public.order_status_history (order_id, status, note) values (o.id, o.status, 'Customer submitted UPI reference');
end; $$;

-- Restore stock once for cancelled / returned / RTO orders
create or replace function public.restore_order_stock(p_order uuid, p_reason public.stock_reason)
returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  update public.orders set stock_restored = true where id = p_order and not stock_restored;
  if not found then return; end if;
  for r in select oi.variant_id, oi.quantity from public.order_items oi
           where oi.order_id = p_order and exists (select 1 from public.inventory_movements m
             where m.order_id = p_order and m.variant_id = oi.variant_id and m.reason = 'sale') loop
    update public.product_variants set stock_available = stock_available + r.quantity where id = r.variant_id;
    insert into public.inventory_movements (variant_id, delta, reason, order_id, created_by)
    values (r.variant_id, r.quantity, p_reason, p_order, (select auth.uid()));
  end loop;
end; $$;

-- Staff: change status (records history + audit)
create or replace function public.admin_update_order(p_order uuid, p_status public.order_status, p_note text default null,
  p_courier text default null, p_tracking text default null, p_tracking_url text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not public.has_role(array['order_manager']::public.app_role[]) then raise exception 'not authorised' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status in ('cancelled','refunded') and p_status <> o.status then raise exception 'This order is closed'; end if;
  if p_status = 'shipped' and coalesce(nullif(trim(p_tracking), ''), o.tracking_number) is null and o.delivery_mode = 'ship' then
    raise exception 'Please add the courier tracking number before marking as shipped';
  end if;
  update public.orders set status = p_status,
    courier_name = coalesce(nullif(trim(p_courier), ''), courier_name),
    tracking_number = coalesce(nullif(trim(p_tracking), ''), tracking_number),
    tracking_url = coalesce(nullif(trim(p_tracking_url), ''), tracking_url),
    payment_status = case when p_status = 'delivered' and payment_method in ('cod','pickup_pay') and payment_status = 'pending' then 'collected'::public.payment_status else payment_status end
  where id = p_order;
  if p_status = 'cancelled' then perform public.restore_order_stock(p_order, 'order_cancelled'); end if;
  if p_status in ('returned','rto') then perform public.restore_order_stock(p_order, 'return'); end if;
  insert into public.order_status_history (order_id, status, note, created_by) values (p_order, p_status, nullif(trim(p_note), ''), (select auth.uid()));
  perform public.write_audit('order_status', 'orders', p_order::text, jsonb_build_object('from', o.status, 'to', p_status));
end; $$;

-- Staff: verify / reject manual UPI payment (actual merchant check)
create or replace function public.admin_verify_payment(p_order uuid, p_verified boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not public.has_role(array['order_manager']::public.app_role[]) then raise exception 'not authorised' using errcode = '42501'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.payment_method <> 'upi_manual' then raise exception 'Only UPI orders need manual verification'; end if;
  update public.orders set payment_status = case when p_verified then 'verified'::public.payment_status else 'rejected'::public.payment_status end,
    status = case when p_verified and status = 'payment_pending' then 'payment_verified'::public.order_status else status end,
    payment_note = nullif(trim(p_note), '')
  where id = p_order;
  insert into public.order_status_history (order_id, status, note, created_by)
  values (p_order, case when p_verified and o.status = 'payment_pending' then 'payment_verified'::public.order_status else o.status end,
          case when p_verified then 'Payment verified by boutique' else 'Payment could not be verified' end, (select auth.uid()));
  perform public.write_audit(case when p_verified then 'payment_verified' else 'payment_rejected' end, 'orders', p_order::text, '{}'::jsonb);
end; $$;

-- ---------- RLS ----------
alter table public.shipping_rules enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.coupon_redemptions enable row level security;

create policy shipping_rules_owner on public.shipping_rules for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy shipping_rules_staff_read on public.shipping_rules for select to authenticated using (public.is_staff());
create policy coupons_owner on public.coupons for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy coupons_staff_read on public.coupons for select to authenticated using (public.is_staff());
create policy orders_own_read on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role(array['order_manager','support']::public.app_role[]));
create policy order_items_read on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid())
    or public.has_role(array['order_manager','support']::public.app_role[]))));
create policy order_history_read on public.order_status_history for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (o.user_id = (select auth.uid())
    or public.has_role(array['order_manager','support']::public.app_role[]))));
create policy coupon_redemptions_staff on public.coupon_redemptions for select to authenticated using (public.is_staff());

grant select on public.shipping_rules, public.coupons, public.orders, public.order_items, public.order_status_history, public.coupon_redemptions to authenticated;
grant insert, update, delete on public.shipping_rules, public.coupons to authenticated;
-- Orders are only written through the functions above.
revoke execute on function public.restore_order_stock(uuid, public.stock_reason) from public, anon, authenticated;
grant execute on function public.quote_shipping(text, text, int), public.place_order(jsonb), public.get_order(text, text),
  public.submit_upi_reference(text, text, text) to anon, authenticated;
revoke execute on function public.admin_update_order(uuid, public.order_status, text, text, text, text), public.admin_verify_payment(uuid, boolean, text) from public, anon;
grant execute on function public.admin_update_order(uuid, public.order_status, text, text, text, text), public.admin_verify_payment(uuid, boolean, text) to authenticated;

-- ---------- Starter configuration (no invented business details) ----------
insert into public.settings (key, value, is_public) values
  ('store.name', '"Yakshi''s Blouse Corner"', true),
  ('store.tagline', '"Designer blouses, crafted to be remembered"', true),
  ('store.whatsapp', 'null', true),
  ('store.phone', 'null', true),
  ('store.email', 'null', true),
  ('store.address', 'null', true),
  ('store.map_url', 'null', true),
  ('store.instagram', 'null', true),
  ('store.hours', '[]', true),
  ('store.gstin', 'null', true),
  ('store.grievance_officer', 'null', true),
  ('store.announcement', '"Home delivery across India · Cash on Delivery available"', true),
  ('payments.cod_enabled', 'true', true),
  ('payments.upi_enabled', 'false', true),
  ('payments.upi_id', 'null', true),
  ('payments.upi_payee_name', 'null', true),
  ('checkout.max_qty_per_item', '5', true),
  ('features.custom_stitching', 'true', true),
  ('features.appointments', 'true', true)
on conflict (key) do nothing;
