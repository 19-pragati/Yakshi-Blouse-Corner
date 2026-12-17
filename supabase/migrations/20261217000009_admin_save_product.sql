-- 009 admin_save_product: saves a product with its cost, collections, photos and sizes in ONE
-- transaction, so a dropped connection can never leave a half-saved product on the shop.
create or replace function public.admin_save_product(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := coalesce((p->>'id')::uuid, gen_random_uuid());
  v_exists boolean;
  img jsonb; var jsonb; i int := 0;
  v_keep_imgs uuid[] := '{}'; v_keep_vars uuid[] := '{}';
  v_var_id uuid;
begin
  if not public.has_role(array['product_manager']::public.app_role[]) then raise exception 'not authorised' using errcode = '42501'; end if;
  if coalesce(trim(p->>'name'), '') = '' then raise exception 'Please give the blouse a name'; end if;
  if (p->>'price_paise')::int is null or (p->>'price_paise')::int <= 0 then raise exception 'Please enter the selling price'; end if;
  if (p->>'status') = 'published' then
    if jsonb_array_length(coalesce(p->'images', '[]')) = 0 then raise exception 'Add at least one photo before publishing'; end if;
    if jsonb_array_length(coalesce(p->'variants', '[]')) = 0 then raise exception 'Add at least one size before publishing'; end if;
  end if;

  select exists (select 1 from public.products where id = v_id) into v_exists;
  if v_exists then
    update public.products set slug = p->>'slug', name = trim(p->>'name'), name_hi = nullif(trim(p->>'name_hi'), ''),
      description = coalesce(p->>'description', ''), status = (p->>'status')::public.product_status,
      category_id = nullif(p->>'category_id', '')::uuid, price_paise = (p->>'price_paise')::int,
      compare_at_paise = nullif(p->>'compare_at_paise', '')::int, fabric = nullif(trim(p->>'fabric'), ''),
      neckline = nullif(trim(p->>'neckline'), ''), back_design = nullif(trim(p->>'back_design'), ''),
      sleeve_length = nullif(trim(p->>'sleeve_length'), ''), embroidery = nullif(trim(p->>'embroidery'), ''),
      closure = nullif(trim(p->>'closure'), ''), padding = nullif(p->>'padding', '')::public.padding_type,
      occasions = coalesce(array(select jsonb_array_elements_text(p->'occasions')), '{}'),
      colour_family = nullif(trim(p->>'colour_family'), ''), tags = coalesce(array(select jsonb_array_elements_text(p->'tags')), '{}'),
      care_instructions = nullif(trim(p->>'care_instructions'), ''), is_made_to_order = coalesce((p->>'is_made_to_order')::boolean, false),
      made_to_order_days = nullif(p->>'made_to_order_days', '')::int, returnable = coalesce((p->>'returnable')::boolean, true),
      is_bestseller = coalesce((p->>'is_bestseller')::boolean, false), tryon_enabled = coalesce((p->>'tryon_enabled')::boolean, false),
      seo_title = nullif(trim(p->>'seo_title'), ''), seo_description = nullif(trim(p->>'seo_description'), '')
    where id = v_id;
  else
    insert into public.products (id, slug, name, name_hi, description, status, category_id, price_paise, compare_at_paise, fabric, neckline,
      back_design, sleeve_length, embroidery, closure, padding, occasions, colour_family, tags, care_instructions, is_made_to_order,
      made_to_order_days, returnable, is_bestseller, tryon_enabled, seo_title, seo_description, created_by)
    values (v_id, p->>'slug', trim(p->>'name'), nullif(trim(p->>'name_hi'), ''), coalesce(p->>'description', ''), (p->>'status')::public.product_status,
      nullif(p->>'category_id', '')::uuid, (p->>'price_paise')::int, nullif(p->>'compare_at_paise', '')::int, nullif(trim(p->>'fabric'), ''),
      nullif(trim(p->>'neckline'), ''), nullif(trim(p->>'back_design'), ''), nullif(trim(p->>'sleeve_length'), ''), nullif(trim(p->>'embroidery'), ''),
      nullif(trim(p->>'closure'), ''), nullif(p->>'padding', '')::public.padding_type, coalesce(array(select jsonb_array_elements_text(p->'occasions')), '{}'),
      nullif(trim(p->>'colour_family'), ''), coalesce(array(select jsonb_array_elements_text(p->'tags')), '{}'), nullif(trim(p->>'care_instructions'), ''),
      coalesce((p->>'is_made_to_order')::boolean, false), nullif(p->>'made_to_order_days', '')::int, coalesce((p->>'returnable')::boolean, true),
      coalesce((p->>'is_bestseller')::boolean, false), coalesce((p->>'tryon_enabled')::boolean, false), nullif(trim(p->>'seo_title'), ''),
      nullif(trim(p->>'seo_description'), ''), (select auth.uid()));
  end if;

  -- private cost
  if nullif(p->>'cost_paise', '') is not null then
    insert into public.product_costs (product_id, cost_paise) values (v_id, (p->>'cost_paise')::int)
    on conflict (product_id) do update set cost_paise = excluded.cost_paise, updated_at = now();
  else
    delete from public.product_costs where product_id = v_id;
  end if;

  -- collections
  delete from public.product_collections where product_id = v_id;
  insert into public.product_collections (product_id, collection_id)
  select v_id, c::uuid from jsonb_array_elements_text(coalesce(p->'collection_ids', '[]')) c on conflict do nothing;

  -- images (order in the array = display order)
  update public.product_images set is_cover = false where product_id = v_id;
  for img in select * from jsonb_array_elements(coalesce(p->'images', '[]')) loop
    if (img->>'storage_path') not like 'products/' || v_id::text || '/%' then raise exception 'Invalid image path'; end if;
    if img ? 'id' and nullif(img->>'id', '') is not null then
      update public.product_images set alt_text = coalesce(img->>'alt_text', ''), view = coalesce(img->>'view', 'other')::public.image_view,
        sort_order = i, is_cover = coalesce((img->>'is_cover')::boolean, false), is_tryon_asset = coalesce((img->>'is_tryon_asset')::boolean, false)
      where id = (img->>'id')::uuid and product_id = v_id;
      v_keep_imgs := v_keep_imgs || (img->>'id')::uuid;
    else
      insert into public.product_images (product_id, storage_path, thumb_path, alt_text, view, sort_order, is_cover, is_tryon_asset, width, height, dominant_hex)
      values (v_id, img->>'storage_path', img->>'thumb_path', coalesce(img->>'alt_text', ''), coalesce(img->>'view', 'other')::public.image_view, i,
        coalesce((img->>'is_cover')::boolean, false), coalesce((img->>'is_tryon_asset')::boolean, false), (img->>'width')::int, (img->>'height')::int, img->>'dominant_hex')
      returning id into v_var_id;
      v_keep_imgs := v_keep_imgs || v_var_id;
    end if;
    i := i + 1;
  end loop;
  delete from public.product_images where product_id = v_id and not (id = any(v_keep_imgs));

  -- sizes / variants: new ones get opening stock (logged), existing ones keep their stock
  i := 0;
  for var in select * from jsonb_array_elements(coalesce(p->'variants', '[]')) loop
    if var ? 'id' and nullif(var->>'id', '') is not null then
      update public.product_variants set sku = var->>'sku', size = trim(var->>'size'), colour_name = nullif(trim(var->>'colour_name'), ''),
        colour_hex = nullif(var->>'colour_hex', ''), price_override_paise = nullif(var->>'price_override_paise', '')::int,
        low_stock_threshold = coalesce((var->>'low_stock_threshold')::int, 2), sort_order = i, is_active = true
      where id = (var->>'id')::uuid and product_id = v_id;
      v_keep_vars := v_keep_vars || (var->>'id')::uuid;
    else
      insert into public.product_variants (product_id, sku, size, colour_name, colour_hex, price_override_paise, stock_available, low_stock_threshold, sort_order)
      values (v_id, var->>'sku', trim(var->>'size'), nullif(trim(var->>'colour_name'), ''), nullif(var->>'colour_hex', ''),
        nullif(var->>'price_override_paise', '')::int, greatest(coalesce((var->>'stock')::int, 0), 0), coalesce((var->>'low_stock_threshold')::int, 2), i)
      returning id into v_var_id;
      v_keep_vars := v_keep_vars || v_var_id;
    end if;
    i := i + 1;
  end loop;
  -- removed sizes: delete if never ordered, otherwise hide (order history must keep its link)
  delete from public.product_variants v where v.product_id = v_id and not (v.id = any(v_keep_vars))
    and not exists (select 1 from public.order_items oi where oi.variant_id = v.id);
  update public.product_variants set is_active = false where product_id = v_id and not (id = any(v_keep_vars));

  return v_id;
end; $$;
revoke execute on function public.admin_save_product(jsonb) from public, anon;
grant execute on function public.admin_save_product(jsonb) to authenticated;
