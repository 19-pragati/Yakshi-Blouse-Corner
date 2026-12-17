-- 002 catalogue: categories, collections, products, variants, images, inventory, search
create type public.product_status as enum ('draft', 'published', 'archived');
create type public.image_view as enum ('front', 'back', 'side', 'detail', 'other');
create type public.padding_type as enum ('padded', 'non_padded', 'optional');
create type public.stock_reason as enum ('initial', 'restock', 'sale', 'order_cancelled', 'return', 'damaged', 'correction', 'exchange');

-- array_to_string is only STABLE; generated columns need an IMMUTABLE wrapper.
create or replace function public.immutable_join(arr text[])
returns text language sql immutable parallel safe set search_path = '' as $$ select coalesce(array_to_string(arr, ' '), '') $$;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  name_hi text check (char_length(name_hi) <= 80),
  description text check (char_length(description) <= 1000),
  image_path text,
  parent_id uuid references public.categories(id) on delete set null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  show_in_nav boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  name_hi text check (char_length(name_hi) <= 80),
  tagline text check (char_length(tagline) <= 160),
  description text check (char_length(description) <= 2000),
  banner_path text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  name_hi text check (char_length(name_hi) <= 120),
  description text not null default '' check (char_length(description) <= 5000),
  status public.product_status not null default 'draft',
  category_id uuid references public.categories(id) on delete set null,
  price_paise int not null check (price_paise > 0),
  compare_at_paise int check (compare_at_paise is null or compare_at_paise >= price_paise),
  fabric text check (char_length(fabric) <= 60),
  neckline text check (char_length(neckline) <= 60),
  back_design text check (char_length(back_design) <= 60),
  sleeve_length text check (char_length(sleeve_length) <= 60),
  embroidery text check (char_length(embroidery) <= 60),
  closure text check (char_length(closure) <= 60),
  padding public.padding_type,
  occasions text[] not null default '{}',
  colour_family text check (char_length(colour_family) <= 30),
  tags text[] not null default '{}',
  care_instructions text check (char_length(care_instructions) <= 1000),
  is_made_to_order boolean not null default false,
  made_to_order_days int check (made_to_order_days between 1 and 90),
  returnable boolean not null default true,
  is_bestseller boolean not null default false,
  tryon_enabled boolean not null default false,
  seo_title text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 170),
  rating_avg numeric(2,1) not null default 0,
  rating_count int not null default 0,
  view_count int not null default 0,
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(name_hi, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(fabric, '') || ' ' || coalesce(colour_family, '') || ' ' ||
      coalesce(neckline, '') || ' ' || coalesce(embroidery, '') || ' ' || coalesce(sleeve_length, '') || ' ' ||
      public.immutable_join(occasions) || ' ' || public.immutable_join(tags)), 'B') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'C')
  ) stored
);
create index products_status_idx on public.products (status, published_at desc);
create index products_category_idx on public.products (category_id);
create index products_search_idx on public.products using gin (search_vector);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_occasions_idx on public.products using gin (occasions);

-- Cost is commercially sensitive: kept out of the public products table.
create table public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost_paise int not null check (cost_paise >= 0),
  updated_at timestamptz not null default now()
);

create table public.product_collections (
  product_id uuid not null references public.products(id) on delete cascade,
  collection_id uuid not null references public.collections(id) on delete cascade,
  sort_order int not null default 0,
  primary key (product_id, collection_id)
);
create index product_collections_collection_idx on public.product_collections (collection_id);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique check (sku ~ '^[A-Z0-9-]{3,40}$'),
  size text not null check (char_length(size) between 1 and 20),
  colour_name text check (char_length(colour_name) <= 40),
  colour_hex text check (colour_hex is null or colour_hex ~ '^#[0-9A-Fa-f]{6}$'),
  price_override_paise int check (price_override_paise is null or price_override_paise > 0),
  stock_available int not null default 0 check (stock_available >= 0),
  stock_reserved int not null default 0 check (stock_reserved >= 0),
  stock_damaged int not null default 0 check (stock_damaged >= 0),
  low_stock_threshold int not null default 2 check (low_stock_threshold >= 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, size, colour_name)
);
create index product_variants_product_idx on public.product_variants (product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  thumb_path text,
  alt_text text not null default '' check (char_length(alt_text) <= 250),
  view public.image_view not null default 'other',
  sort_order int not null default 0,
  is_cover boolean not null default false,
  is_tryon_asset boolean not null default false,
  width int, height int,
  dominant_hex text check (dominant_hex is null or dominant_hex ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);
create unique index product_images_one_cover on public.product_images (product_id) where is_cover;

create table public.inventory_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  delta int not null check (delta <> 0),
  reason public.stock_reason not null,
  note text check (char_length(note) <= 500),
  order_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);

-- Timestamps + publish date
create trigger categories_touch before update on public.categories for each row execute function public.touch_updated_at();
create trigger collections_touch before update on public.collections for each row execute function public.touch_updated_at();
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger variants_touch before update on public.product_variants for each row execute function public.touch_updated_at();

create or replace function public.set_published_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end; $$;
create trigger products_published_at before insert or update on public.products
  for each row execute function public.set_published_at();

create trigger products_audit after insert or update or delete on public.products for each row execute function public.audit_row_change();
create trigger categories_audit after insert or update or delete on public.categories for each row execute function public.audit_row_change();
create trigger collections_audit after insert or update or delete on public.collections for each row execute function public.audit_row_change();
create trigger product_costs_audit after insert or update or delete on public.product_costs for each row execute function public.audit_row_change();

-- Staff stock adjustment with mandatory reason (transactional, row-locked)
create or replace function public.adjust_stock(p_variant uuid, p_delta int, p_reason public.stock_reason, p_note text)
returns int language plpgsql security definer set search_path = '' as $$
declare v_new int;
begin
  if not public.has_role(array['product_manager','order_manager']::public.app_role[]) then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  if p_delta = 0 then raise exception 'Change must not be zero'; end if;
  if p_reason in ('sale') then raise exception 'Sales are recorded by orders'; end if;
  if coalesce(trim(p_note), '') = '' and p_reason = 'correction' then
    raise exception 'Please write a reason for this correction';
  end if;
  update public.product_variants set stock_available = stock_available + p_delta,
    stock_damaged = stock_damaged + case when p_reason = 'damaged' then -p_delta else 0 end
  where id = p_variant returning stock_available into v_new;
  if not found then raise exception 'Variant not found'; end if;
  if v_new < 0 then raise exception 'Stock cannot go below zero'; end if;
  insert into public.inventory_movements (variant_id, delta, reason, note, created_by)
  values (p_variant, p_delta, p_reason, nullif(trim(p_note), ''), (select auth.uid()));
  return v_new;
end; $$;

-- ---------- Search ----------
-- Typo-tolerant search: full-text match OR trigram similarity on the name.
create or replace function public.search_products(q text, max_results int default 24)
returns table (id uuid, rank real)
language sql stable security invoker set search_path = '' as $$
  with t as (select trim(q) as q, websearch_to_tsquery('simple', trim(q)) as tsq)
  select p.id,
    (ts_rank(p.search_vector, t.tsq) * 2 + extensions.similarity(p.name, t.q))::real as rank
  from public.products p, t
  where p.status = 'published' and char_length(t.q) > 0
    and (p.search_vector @@ t.tsq
         or extensions.similarity(p.name, t.q) > 0.2
         or p.name ilike '%' || t.q || '%')
  order by rank desc
  limit least(greatest(max_results, 1), 60);
$$;

-- Fuzzy word-level search: any word in the query matching (used for typo recovery)
create or replace function public.suggest_products(q text)
returns table (id uuid, name text, slug text)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.name, p.slug from public.products p
  where p.status = 'published' and char_length(trim(q)) >= 2
    and (extensions.word_similarity(trim(q), p.name) > 0.3 or p.name ilike trim(q) || '%')
  order by extensions.word_similarity(trim(q), p.name) desc
  limit 8;
$$;

-- ---------- RLS ----------
alter table public.categories enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.product_collections enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory_movements enable row level security;

create policy categories_read on public.categories for select to anon, authenticated using (is_active or public.is_staff());
create policy categories_write on public.categories for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy collections_read on public.collections for select to anon, authenticated using (is_active or public.is_staff());
create policy collections_write on public.collections for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy products_read on public.products for select to anon, authenticated using (status = 'published' or public.is_staff());
create policy products_write on public.products for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy product_costs_staff on public.product_costs for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy product_collections_read on public.product_collections for select to anon, authenticated using (
  public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy product_collections_write on public.product_collections for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy variants_read on public.product_variants for select to anon, authenticated using (
  public.is_staff() or (is_active and exists (select 1 from public.products p where p.id = product_id and p.status = 'published')));
create policy variants_write on public.product_variants for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy images_read on public.product_images for select to anon, authenticated using (
  public.is_staff() or exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy images_write on public.product_images for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy movements_read on public.inventory_movements for select to authenticated
  using (public.has_role(array['product_manager','order_manager']::public.app_role[]));

-- ---------- Grants ----------
grant select on public.categories, public.collections, public.products, public.product_collections,
  public.product_variants, public.product_images to anon, authenticated;
grant insert, delete on public.categories, public.collections, public.products, public.product_collections,
  public.product_variants, public.product_images, public.product_costs to authenticated;
grant update on public.categories, public.collections, public.product_collections, public.product_images, public.product_costs to authenticated;
-- Column-level update grants: rating/view counters and stock are server-maintained.
grant update (slug, name, name_hi, description, status, category_id, price_paise, compare_at_paise, fabric, neckline,
  back_design, sleeve_length, embroidery, closure, padding, occasions, colour_family, tags, care_instructions,
  is_made_to_order, made_to_order_days, returnable, is_bestseller, tryon_enabled, seo_title, seo_description, published_at)
  on public.products to authenticated;
grant update (sku, size, colour_name, colour_hex, price_override_paise, low_stock_threshold, sort_order, is_active)
  on public.product_variants to authenticated;
grant select on public.product_costs, public.inventory_movements to authenticated;

-- Opening stock entered when a variant is created is logged as an 'initial' movement.
create or replace function public.log_initial_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stock_available > 0 then
    insert into public.inventory_movements (variant_id, delta, reason, note, created_by)
    values (new.id, new.stock_available, 'initial', 'Opening stock', (select auth.uid()));
  end if;
  return new;
end; $$;
create trigger variants_initial_stock after insert on public.product_variants
  for each row execute function public.log_initial_stock();

grant execute on function public.search_products(text, int), public.suggest_products(text) to anon, authenticated;
grant execute on function public.adjust_stock(uuid, int, public.stock_reason, text) to authenticated;
revoke execute on function public.adjust_stock(uuid, int, public.stock_reason, text) from anon, public;
