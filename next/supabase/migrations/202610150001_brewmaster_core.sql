-- BrewMaster core schema. Apply to a new Supabase project before enabling live sign-up.
create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id),
  location text not null default '',
  currency text not null default 'INR' check (currency = 'INR'),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  timezone text not null default 'Asia/Kolkata',
  operating_hours text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'staff' check (role in ('owner','manager','staff')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index if not exists store_members_user_id_idx on public.store_members(user_id);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  category text not null default 'Other',
  description text not null default '',
  price numeric(12,2) not null check (price >= 0),
  cost_estimate numeric(12,2) not null default 0 check (cost_estimate >= 0),
  available boolean not null default true,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, name)
);
create index if not exists products_store_id_idx on public.products(store_id);

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  category text not null default 'Ingredient',
  unit text not null,
  quantity numeric(14,3) not null default 0 check (quantity >= 0),
  reorder_level numeric(14,3) not null default 0 check (reorder_level >= 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  updated_at timestamptz not null default now(),
  unique (store_id, name)
);
create index if not exists ingredients_store_id_idx on public.ingredients(store_id);

create table if not exists public.recipes (
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  quantity numeric(14,3) not null check (quantity > 0),
  primary key (product_id, ingredient_id)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  loyalty_points integer not null default 0 check (loyalty_points >= 0),
  created_at timestamptz not null default now(),
  unique (store_id, email)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  created_by uuid not null references auth.users(id),
  client_request_id uuid not null,
  status text not null default 'New' check (status in ('New','Preparing','Ready','Completed','Cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','refunded')),
  payment_method text not null default 'cash' check (payment_method in ('cash','razorpay','other')),
  payment_gateway_order_id text unique,
  payment_gateway_payment_id text unique,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  tax numeric(12,2) not null check (tax >= 0),
  total numeric(12,2) not null check (total >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (store_id, client_request_id)
);
create index if not exists orders_store_created_idx on public.orders(store_id, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);
create index if not exists order_items_order_id_idx on public.order_items(order_id);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  quantity_delta numeric(14,3) not null check (quantity_delta <> 0),
  movement_type text not null check (movement_type in ('sale_usage','receipt','adjustment','waste')),
  reference_id uuid,
  note text not null default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index if not exists inventory_sale_usage_once_idx
  on public.inventory_movements(store_id, reference_id, ingredient_id)
  where movement_type = 'sale_usage';
create index if not exists inventory_movements_store_created_idx on public.inventory_movements(store_id, created_at desc);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  lead_days integer not null default 0 check (lead_days >= 0),
  created_at timestamptz not null default now(),
  unique (store_id, name)
);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  status text not null default 'Draft' check (status in ('Draft','Ordered','Received','Cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  received_at timestamptz
);
create table if not exists public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0)
);

create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  role text not null default 'Barista',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  staff_member_id uuid not null references public.staff_members(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  attendance_status text not null default 'scheduled' check (attendance_status in ('scheduled','present','absent','completed')),
  check (ends_at > starts_at)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  description text not null,
  category text not null default 'Other',
  amount numeric(12,2) not null check (amount >= 0),
  spent_at date not null default current_date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create or replace function private.user_store_ids()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select sm.store_id from public.store_members sm
  where sm.user_id = (select auth.uid()) and sm.active
$$;

create or replace function private.can_manage_store(target_store_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.store_members sm
    where sm.store_id = target_store_id and sm.user_id = (select auth.uid())
      and sm.active and sm.role in ('owner','manager')
  )
$$;

revoke all on function private.user_store_ids() from public, anon;
revoke all on function private.can_manage_store(uuid) from public, anon;
grant execute on function private.user_store_ids() to authenticated;
grant execute on function private.can_manage_store(uuid) to authenticated;

create table if not exists private.copilot_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 0
);

create or replace function public.consume_copilot_quota()
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  hour_start timestamptz := date_trunc('hour', now());
  new_count integer;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  insert into private.copilot_usage(user_id, window_started_at, request_count)
  values (current_user_id, hour_start, 1)
  on conflict (user_id) do update set
    window_started_at = case when private.copilot_usage.window_started_at < hour_start then hour_start else private.copilot_usage.window_started_at end,
    request_count = case when private.copilot_usage.window_started_at < hour_start then 1 else private.copilot_usage.request_count + 1 end
  returning request_count into new_count;
  return new_count <= 30;
end;
$$;
revoke all on function public.consume_copilot_quota() from public, anon;
grant execute on function public.consume_copilot_quota() to authenticated;

create or replace function public.get_copilot_metrics(p_store_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if p_store_id not in (select private.user_store_ids()) then raise exception 'Store access denied'; end if;
  return jsonb_build_object(
    'completedOrdersLast7Days', (select count(*) from public.orders where store_id = p_store_id and status = 'Completed' and created_at >= now() - interval '7 days'),
    'salesLast7Days', (select coalesce(sum(total), 0) from public.orders where store_id = p_store_id and status = 'Completed' and created_at >= now() - interval '7 days'),
    'lowStock', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'quantity', quantity, 'unit', unit, 'reorderLevel', reorder_level)) from public.ingredients where store_id = p_store_id and quantity <= reorder_level), '[]'::jsonb),
    'availableProducts', (select count(*) from public.products where store_id = p_store_id and available)
  );
end;
$$;
revoke all on function public.get_copilot_metrics(uuid) from public, anon;
grant execute on function public.get_copilot_metrics(uuid) to authenticated;

create or replace function public.bootstrap_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  new_store_id uuid;
  requested_store_name text;
begin
  requested_store_name := left(trim(coalesce(new.raw_user_meta_data ->> 'store_name', 'My Coffee Shop')), 80);
  if char_length(requested_store_name) < 2 then requested_store_name := 'My Coffee Shop'; end if;
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  insert into public.stores(name, owner_id) values (requested_store_name, new.id)
  returning id into new_store_id;
  insert into public.store_members(store_id, user_id, role) values (new_store_id, new.id, 'owner');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_brewmaster on auth.users;
create trigger on_auth_user_created_brewmaster
  after insert on auth.users
  for each row execute procedure public.bootstrap_new_user();

alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.products enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.staff_members enable row level security;
alter table public.shifts enable row level security;
alter table public.expenses enable row level security;

revoke all on public.profiles, public.stores, public.store_members, public.products,
  public.ingredients, public.recipes, public.customers, public.orders,
  public.order_items, public.inventory_movements, public.suppliers,
  public.purchase_orders, public.purchase_order_items, public.staff_members,
  public.shifts, public.expenses from anon;
grant select, insert, update on public.profiles to authenticated;
grant select, update on public.stores to authenticated;
grant select on public.store_members to authenticated;
grant select, insert, update, delete on public.products, public.ingredients, public.recipes,
  public.customers,
  public.suppliers, public.purchase_orders, public.purchase_order_items,
  public.staff_members, public.shifts, public.expenses to authenticated;
grant select on public.orders, public.order_items, public.inventory_movements to authenticated;

create policy "profiles_read_self" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_insert_self" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles_update_self" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "stores_read_members" on public.stores for select to authenticated using (id in (select private.user_store_ids()));
create policy "stores_update_managers" on public.stores for update to authenticated using (private.can_manage_store(id)) with check (private.can_manage_store(id));
create policy "members_read_own_or_store" on public.store_members for select to authenticated using (user_id = (select auth.uid()) or store_id in (select private.user_store_ids()));

-- Orders and inventory changes go through database functions or trusted server code.
revoke insert, update, delete on public.orders, public.order_items, public.inventory_movements from authenticated;

do $$
declare tbl text;
begin
  foreach tbl in array array['products','ingredients','recipes','customers','orders','order_items','inventory_movements','suppliers','purchase_orders','purchase_order_items','staff_members','shifts','expenses'] loop
    execute format('create policy %I on public.%I for select to authenticated using (store_id in (select private.user_store_ids()))', tbl || '_read_members', tbl);
    execute format('create policy %I on public.%I for insert to authenticated with check (store_id in (select private.user_store_ids()))', tbl || '_insert_members', tbl);
    execute format('create policy %I on public.%I for update to authenticated using (store_id in (select private.user_store_ids())) with check (store_id in (select private.user_store_ids()))', tbl || '_update_members', tbl);
    execute format('create policy %I on public.%I for delete to authenticated using (store_id in (select private.user_store_ids()))', tbl || '_delete_members', tbl);
  end loop;
end $$;

create or replace function public.create_pos_order(
  p_store_id uuid,
  p_client_request_id uuid,
  p_items jsonb,
  p_customer_id uuid default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  created_order_id uuid;
  row_item record;
  current_product public.products%rowtype;
  current_store public.stores%rowtype;
  computed_subtotal numeric(12,2) := 0;
  computed_tax numeric(12,2) := 0;
  computed_total numeric(12,2) := 0;
begin
  if p_store_id not in (select private.user_store_ids()) then raise exception 'Store access denied'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then raise exception 'Order must contain 1 to 100 items'; end if;
  if p_customer_id is not null and not exists (select 1 from public.customers where id = p_customer_id and store_id = p_store_id) then raise exception 'Customer is not part of this store'; end if;
  select * into current_store from public.stores where id = p_store_id for share;

  select id into created_order_id from public.orders where store_id = p_store_id and client_request_id = p_client_request_id;
  if created_order_id is not null then return created_order_id; end if;

  for row_item in select value from jsonb_array_elements(p_items) loop
    if (row_item.value ->> 'quantity') !~ '^[1-9][0-9]{0,2}$' then raise exception 'Invalid item quantity'; end if;
    select * into current_product from public.products
      where id = (row_item.value ->> 'product_id')::uuid and store_id = p_store_id and available for share;
    if not found then raise exception 'Product is unavailable'; end if;
    computed_subtotal := computed_subtotal + current_product.price * (row_item.value ->> 'quantity')::integer;
  end loop;
  computed_tax := round(computed_subtotal * current_store.tax_rate / 100, 2);
  computed_total := computed_subtotal + computed_tax;
  insert into public.orders(store_id, customer_id, created_by, client_request_id, subtotal, tax, total)
  values (p_store_id, p_customer_id, auth.uid(), p_client_request_id, computed_subtotal, computed_tax, computed_total)
  on conflict (store_id, client_request_id) do nothing
  returning id into created_order_id;
  if created_order_id is null then
    select id into created_order_id from public.orders where store_id = p_store_id and client_request_id = p_client_request_id;
    return created_order_id;
  end if;
  for row_item in select value from jsonb_array_elements(p_items) loop
    select * into current_product from public.products where id = (row_item.value ->> 'product_id')::uuid and store_id = p_store_id;
    insert into public.order_items(store_id, order_id, product_id, product_name, quantity, unit_price, line_total)
    values (p_store_id, created_order_id, current_product.id, current_product.name,
      (row_item.value ->> 'quantity')::integer, current_product.price,
      current_product.price * (row_item.value ->> 'quantity')::integer);
  end loop;
  return created_order_id;
end;
$$;
revoke all on function public.create_pos_order(uuid, uuid, jsonb, uuid) from public, anon;
grant execute on function public.create_pos_order(uuid, uuid, jsonb, uuid) to authenticated;

create or replace function public.complete_order(p_order_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  target_order public.orders%rowtype;
  recipe_item record;
begin
  select * into target_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if target_order.store_id not in (select private.user_store_ids()) then raise exception 'Store access denied'; end if;
  if target_order.status = 'Completed' then return; end if;
  if target_order.status = 'Cancelled' then raise exception 'Cancelled order cannot be completed'; end if;
  if target_order.status <> 'Ready' then raise exception 'Order must be ready before completion'; end if;
  for recipe_item in
    select r.ingredient_id, sum(r.quantity * oi.quantity)::numeric(14,3) as qty
    from public.order_items oi join public.recipes r on r.product_id = oi.product_id and r.store_id = oi.store_id
    where oi.order_id = p_order_id and oi.store_id = target_order.store_id
    group by r.ingredient_id
    order by r.ingredient_id
  loop
    perform 1 from public.ingredients where id = recipe_item.ingredient_id and store_id = target_order.store_id for update;
    update public.ingredients set quantity = quantity - recipe_item.qty, updated_at = now()
    where id = recipe_item.ingredient_id and store_id = target_order.store_id and quantity >= recipe_item.qty;
    if not found then raise exception 'Insufficient inventory to complete order'; end if;
    insert into public.inventory_movements(store_id, ingredient_id, quantity_delta, movement_type, reference_id, note, created_by)
    values (target_order.store_id, recipe_item.ingredient_id, -recipe_item.qty, 'sale_usage', p_order_id, 'Recipe consumption', auth.uid())
    on conflict (store_id, reference_id, ingredient_id) where movement_type = 'sale_usage' do nothing;
  end loop;
  update public.orders set status = 'Completed', completed_at = now() where id = p_order_id;
end;
$$;
revoke all on function public.complete_order(uuid) from public, anon;
grant execute on function public.complete_order(uuid) to authenticated;

create or replace function public.advance_order_status(p_order_id uuid, p_next_status text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  current_status text;
  current_store_id uuid;
begin
  select status, store_id into current_status, current_store_id from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if current_store_id not in (select private.user_store_ids()) then raise exception 'Store access denied'; end if;
  if p_next_status = current_status then return; end if;
  if p_next_status = 'Completed' then
    if current_status <> 'Ready' then raise exception 'Order must be ready before completion'; end if;
    perform public.complete_order(p_order_id);
    return;
  end if;
  if not ((current_status = 'New' and p_next_status in ('Preparing','Cancelled'))
      or (current_status = 'Preparing' and p_next_status in ('Ready','Cancelled'))
      or (current_status = 'Ready' and p_next_status = 'Cancelled')) then
    raise exception 'Invalid order status transition';
  end if;
  update public.orders set status = p_next_status where id = p_order_id;
end;
$$;
revoke all on function public.advance_order_status(uuid, text) from public, anon;
grant execute on function public.advance_order_status(uuid, text) to authenticated;
