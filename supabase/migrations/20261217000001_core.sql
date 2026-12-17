-- Yakshi's Blouse Corner — 001 core: extensions, roles, profiles, settings, audit
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------- Roles ----------
create type public.app_role as enum ('owner', 'product_manager', 'order_manager', 'support');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^[6-9][0-9]{9}$'),
  preferred_language text not null default 'en' check (preferred_language in ('en','hi')),
  newsletter_opt_in boolean not null default false,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.staff_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Role helpers. SECURITY DEFINER so policies can call them without recursion;
-- they only ever check the *calling* user (auth.uid()).
create or replace function public.has_role(roles public.app_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_roles s
    where s.user_id = (select auth.uid()) and (s.role = any(roles) or s.role = 'owner')
  );
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()));
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_roles s where s.user_id = (select auth.uid()) and s.role = 'owner');
$$;

-- New user -> profile row
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120))
  on conflict (id) do nothing;
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- Business settings (key/value, public flag) ----------
create table public.settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- ---------- Audit log ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create or replace function public.write_audit(p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor, action, entity, entity_id, details)
  values ((select auth.uid()), p_action, p_entity, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

-- Generic audit trigger for staff-edited tables
create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id text;
begin
  v_id := coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'key', to_jsonb(old)->>'key');
  insert into public.audit_logs (actor, action, entity, entity_id, details)
  values ((select auth.uid()), lower(tg_op), tg_table_name, v_id,
          case when tg_op = 'DELETE' then jsonb_build_object('old', to_jsonb(old)) else '{}'::jsonb end);
  return coalesce(new, old);
end; $$;

create trigger settings_audit after insert or update or delete on public.settings
  for each row execute function public.audit_row_change();
create trigger staff_roles_audit after insert or update or delete on public.staff_roles
  for each row execute function public.audit_row_change();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.staff_roles enable row level security;
alter table public.settings enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.has_role(array['order_manager','support']::public.app_role[]));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Only owners manage roles; staff can see their own.
create policy staff_roles_read on public.staff_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.is_owner());
create policy staff_roles_owner_write on public.staff_roles for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

create policy settings_public_read on public.settings for select to anon, authenticated
  using (is_public or public.is_staff());
create policy settings_owner_write on public.settings for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

create policy audit_owner_read on public.audit_logs for select to authenticated
  using (public.is_owner());

-- ---------- Grants (explicit; required for new projects) ----------
grant usage on schema public to anon, authenticated;
grant select, update (full_name, phone, preferred_language, newsletter_opt_in, deletion_requested_at) on public.profiles to authenticated;
grant select, insert, delete on public.staff_roles to authenticated;
grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;
grant select on public.audit_logs to authenticated;
revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.has_role(public.app_role[]), public.is_staff(), public.is_owner() to anon, authenticated;
