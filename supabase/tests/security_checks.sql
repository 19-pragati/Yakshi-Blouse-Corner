-- Database security & checkout checks. Run in the Supabase SQL editor (or via MCP execute_sql).
-- Everything happens inside one DO block that ends by raising its results, so ALL test data is
-- rolled back automatically — nothing touches real business records.
-- Last run 2026-12-17: every check passed (see docs/TEST_RESULTS.md).
do $$
declare
  v_prod uuid; v_var uuid; v_res jsonb; v_out text := ''; v_n int;
  u_a uuid := gen_random_uuid(); u_b uuid := gen_random_uuid(); u_pm uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, aud, role) values (u_a, 'a@test.invalid', 'authenticated', 'authenticated'),
    (u_b, 'b@test.invalid', 'authenticated', 'authenticated'), (u_pm, 'pm@test.invalid', 'authenticated', 'authenticated');
  insert into public.staff_roles (user_id, role) values (u_pm, 'product_manager');
  insert into public.shipping_rules (name, base_fee_paise, cod_fee_paise) values ('TEST all India', 9900, 4900);
  insert into public.products (slug, name, price_paise, status) values ('test-silk', 'TEST Silk Blouse', 189900, 'published') returning id into v_prod;
  insert into public.product_costs values (v_prod, 90000);
  insert into public.product_variants (product_id, sku, size, stock_available) values (v_prod, 'TEST-SILK-M', 'M', 2) returning id into v_var;

  -- Anonymous visitor
  perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  begin perform count(*) from public.orders; v_out := v_out || 'A1 FAIL; ';
  exception when insufficient_privilege then v_out := v_out || 'A1 PASS anon cannot read orders; '; end;
  begin perform count(*) from public.product_costs; v_out := v_out || 'A2 FAIL; ';
  exception when insufficient_privilege then v_out := v_out || 'A2 PASS anon cannot read costs; '; end;
  begin insert into public.products (slug, name, price_paise) values ('hack', 'Hack', 100); v_out := v_out || 'A3 FAIL; ';
  exception when others then v_out := v_out || 'A3 PASS anon cannot add products; '; end;
  -- client-sent price is ignored; server computes 189900 + 9900 shipping + 4900 COD = 204700
  v_res := public.place_order(jsonb_build_object('idempotency_key', 'test-key-0000000001', 'payment_method', 'cod',
    'items', jsonb_build_array(jsonb_build_object('variant_id', v_var, 'quantity', 1, 'price_paise', 1)),
    'customer', jsonb_build_object('name','Test Buyer','phone','9876543210','address_line1','12 Test Lane','city','Kolkata','state','West Bengal','pincode','700001')));
  v_out := v_out || 'A4 total=' || (v_res->>'total_paise') || ' (expect 204700); ';
  v_out := v_out || 'A5 duplicate submit -> ' || (public.place_order(jsonb_build_object('idempotency_key', 'test-key-0000000001',
    'payment_method', 'cod', 'items', jsonb_build_array(jsonb_build_object('variant_id', v_var, 'quantity', 1)), 'customer', '{}'::jsonb))->>'duplicate') || '; ';
  begin
    perform public.place_order(jsonb_build_object('idempotency_key', 'test-key-0000000002', 'payment_method', 'cod',
      'items', jsonb_build_array(jsonb_build_object('variant_id', v_var, 'quantity', 2)),
      'customer', jsonb_build_object('name','Other','phone','9876543211','address_line1','1 Lane','city','Kolkata','state','West Bengal','pincode','700001')));
    v_out := v_out || 'A6 FAIL oversold; ';
  exception when others then v_out := v_out || 'A6 PASS oversell blocked; '; end;
  v_out := v_out || 'A7 wrong token -> ' || coalesce(public.get_order(v_res->>'order_number', 'deadbeef')::text, 'null') || '; ';
  begin perform public.admin_update_order((v_res->>'order_id')::uuid, 'delivered'); v_out := v_out || 'A8 FAIL; ';
  exception when others then v_out := v_out || 'A8 PASS anon cannot change order status; '; end;
  execute 'reset role';

  -- Customer A
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_a)::text, true);
  execute 'set local role authenticated';
  begin insert into public.staff_roles values (u_a, 'owner', null, now()); v_out := v_out || 'C1 FAIL self-promoted; ';
  exception when others then v_out := v_out || 'C1 PASS role escalation blocked; '; end;
  update public.products set price_paise = 100 where id = v_prod; get diagnostics v_n = row_count;
  v_out := v_out || 'C2 customer price edits=' || v_n || ' (expect 0); ';
  select count(*) into v_n from public.product_costs; v_out := v_out || 'C3 customer sees costs=' || v_n || ' (expect 0); ';
  execute 'reset role';

  -- Customer B cannot see the guest order
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_b)::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.orders; v_out := v_out || 'B1 B sees orders=' || v_n || ' (expect 0); ';
  v_out := v_out || 'B2 get_order without token -> ' || coalesce(public.get_order(v_res->>'order_number')::text, 'null') || '; ';
  execute 'reset role';

  -- Product manager
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_pm)::text, true);
  execute 'set local role authenticated';
  update public.products set price_paise = 199900 where id = v_prod; get diagnostics v_n = row_count;
  v_out := v_out || 'P1 PM price edits=' || v_n || ' (expect 1); ';
  begin update public.product_variants set stock_available = 99 where id = v_var; v_out := v_out || 'P2 FAIL; ';
  exception when insufficient_privilege then v_out := v_out || 'P2 PASS direct stock edit blocked; '; end;
  v_out := v_out || 'P3 adjust_stock +5 -> ' || public.adjust_stock(v_var, 5, 'restock', 'New batch') || ' (expect 6); ';
  select count(*) into v_n from public.orders; v_out := v_out || 'P4 PM sees orders=' || v_n || ' (expect 0); ';
  execute 'reset role';

  raise exception 'RESULTS: %', v_out;
end $$;
