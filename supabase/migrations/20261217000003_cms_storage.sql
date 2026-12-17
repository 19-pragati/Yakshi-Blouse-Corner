-- 003 CMS content, wishlist, newsletter, analytics events, storage buckets
create table public.banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null default 'hero' check (placement in ('hero', 'promo', 'collection_strip')),
  eyebrow text check (char_length(eyebrow) <= 60),
  title text not null check (char_length(title) between 1 and 120),
  title_hi text check (char_length(title_hi) <= 120),
  subtitle text check (char_length(subtitle) <= 240),
  subtitle_hi text check (char_length(subtitle_hi) <= 240),
  cta_label text check (char_length(cta_label) <= 40),
  cta_href text check (cta_href is null or cta_href ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  image_path text,
  image_alt text not null default '' check (char_length(image_alt) <= 250),
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- Testimonials must be real: staff enter them with the customer's permission.
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(customer_name) between 1 and 60),
  city text check (char_length(city) <= 60),
  quote text not null check (char_length(quote) between 10 and 600),
  consent_confirmed boolean not null default false,
  is_published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  check (not is_published or consent_confirmed)
);

create table public.cms_pages (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  title text not null check (char_length(title) <= 120),
  title_hi text,
  body_html text not null default '',
  body_html_hi text,
  is_published boolean not null default false,
  needs_owner_review boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) <= 300),
  question_hi text,
  answer text not null check (char_length(answer) <= 3000),
  answer_hi text,
  topic text not null default 'general',
  sort_order int not null default 0,
  is_published boolean not null default true
);

create table public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  consent_text text not null,
  consented_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  source text not null default 'footer'
);

-- Privacy-conscious analytics: no IPs, no photos; random per-browser session id only.
create table public.analytics_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in (
    'product_view','search','search_zero','wishlist_add','cart_add','checkout_start','purchase',
    'tryon_start','tryon_add_to_cart','photo_search','voice_search')),
  product_id uuid references public.products(id) on delete set null,
  session_id text check (char_length(session_id) <= 64),
  user_id uuid references auth.users(id) on delete set null,
  term text check (char_length(term) <= 120),
  created_at timestamptz not null default now()
);
create index analytics_events_type_time_idx on public.analytics_events (event_type, created_at desc);
create index analytics_events_product_idx on public.analytics_events (product_id) where product_id is not null;

create or replace function public.bump_product_view()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.event_type = 'product_view' and new.product_id is not null then
    update public.products set view_count = view_count + 1 where id = new.product_id;
  end if;
  new.user_id := (select auth.uid());
  return new;
end; $$;
create trigger analytics_events_before before insert on public.analytics_events
  for each row execute function public.bump_product_view();

create trigger banners_touch before update on public.banners for each row execute function public.touch_updated_at();
create trigger banners_audit after insert or update or delete on public.banners for each row execute function public.audit_row_change();
create trigger cms_pages_audit after insert or update or delete on public.cms_pages for each row execute function public.audit_row_change();
create trigger testimonials_audit after insert or update or delete on public.testimonials for each row execute function public.audit_row_change();

alter table public.banners enable row level security;
alter table public.testimonials enable row level security;
alter table public.cms_pages enable row level security;
alter table public.faqs enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.analytics_events enable row level security;

create policy banners_read on public.banners for select to anon, authenticated using (
  public.is_staff() or (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())));
create policy banners_write on public.banners for all to authenticated
  using (public.has_role(array['product_manager']::public.app_role[])) with check (public.has_role(array['product_manager']::public.app_role[]));

create policy testimonials_read on public.testimonials for select to anon, authenticated using (is_published or public.is_staff());
create policy testimonials_write on public.testimonials for all to authenticated
  using (public.has_role(array['product_manager','support']::public.app_role[])) with check (public.has_role(array['product_manager','support']::public.app_role[]));

create policy cms_read on public.cms_pages for select to anon, authenticated using (is_published or public.is_staff());
create policy cms_write on public.cms_pages for all to authenticated using (public.is_owner()) with check (public.is_owner());

create policy faqs_read on public.faqs for select to anon, authenticated using (is_published or public.is_staff());
create policy faqs_write on public.faqs for all to authenticated
  using (public.has_role(array['support']::public.app_role[])) with check (public.has_role(array['support']::public.app_role[]));

create policy wishlist_own on public.wishlist_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy newsletter_signup on public.newsletter_subscribers for insert to anon, authenticated
  with check (unsubscribed_at is null and char_length(consent_text) > 10);
create policy newsletter_staff_read on public.newsletter_subscribers for select to authenticated using (public.is_owner());

create policy analytics_insert on public.analytics_events for insert to anon, authenticated with check (true);
create policy analytics_staff_read on public.analytics_events for select to authenticated using (public.is_staff());

grant select on public.banners, public.testimonials, public.cms_pages, public.faqs to anon, authenticated;
grant insert, update, delete on public.banners, public.testimonials, public.cms_pages, public.faqs to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;
grant insert (email, consent_text, source) on public.newsletter_subscribers to anon, authenticated;
grant select on public.newsletter_subscribers to authenticated;
grant insert (event_type, product_id, session_id, term) on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('catalogue', 'catalogue', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('customer-uploads', 'customer-uploads', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- Public catalogue images: anyone reads, product managers write.
create policy catalogue_write on storage.objects for insert to authenticated
  with check (bucket_id = 'catalogue' and public.has_role(array['product_manager']::public.app_role[]));
create policy catalogue_update on storage.objects for update to authenticated
  using (bucket_id = 'catalogue' and public.has_role(array['product_manager']::public.app_role[]));
create policy catalogue_delete on storage.objects for delete to authenticated
  using (bucket_id = 'catalogue' and public.has_role(array['product_manager']::public.app_role[]));

-- Private customer files live under <user-id>/...; staff can read for verification.
create policy customer_uploads_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'customer-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy customer_uploads_read on storage.objects for select to authenticated
  using (bucket_id = 'customer-uploads' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or public.has_role(array['order_manager','support']::public.app_role[])));
create policy customer_uploads_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'customer-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy payment_proofs_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and public.has_role(array['order_manager']::public.app_role[]));
