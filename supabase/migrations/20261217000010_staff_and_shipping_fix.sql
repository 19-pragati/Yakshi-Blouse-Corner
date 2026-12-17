-- 010 staff management by email (owner only) + PIN-only delivery check fix.

-- Owner: list staff with their emails
create or replace function public.admin_list_staff()
returns table (user_id uuid, email text, full_name text, roles public.app_role[])
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, p.full_name, array_agg(s.role order by s.role)
  from public.staff_roles s join auth.users u on u.id = s.user_id left join public.profiles p on p.id = u.id
  where public.is_owner()
  group by u.id, u.email, p.full_name
  order by u.email;
$$;

-- Owner: give or remove a role. The person must already have a customer account (signed up).
create or replace function public.admin_set_staff_role(p_email text, p_role public.app_role, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_owners int;
begin
  if not public.is_owner() then raise exception 'Only the owner can change staff access' using errcode = '42501'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'No account uses that email yet. Ask them to create an account on the shop first, then try again.'; end if;
  if p_grant then
    insert into public.staff_roles (user_id, role, granted_by) values (v_user, p_role, (select auth.uid())) on conflict do nothing;
  else
    if p_role = 'owner' then
      select count(*) into v_owners from public.staff_roles where role = 'owner';
      if v_owners <= 1 then raise exception 'The shop must always have at least one owner'; end if;
    end if;
    delete from public.staff_roles where user_id = v_user and role = p_role;
  end if;
end; $$;

revoke execute on function public.admin_list_staff(), public.admin_set_staff_role(text, public.app_role, boolean) from public, anon;
grant execute on function public.admin_list_staff(), public.admin_set_staff_role(text, public.app_role, boolean) to authenticated;

-- A PIN-code check on the product page has no state yet: in that case let state-specific zones match too.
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
    and (cardinality(s.states) = 0 or nullif(p_state, '') is null or p_state = any(s.states))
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
