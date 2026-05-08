
-- ============ ROLES ============
create type public.app_role as enum ('super_admin', 'restaurant_admin', 'cozinha');
create type public.restaurant_plan as enum ('basico', 'completo');
create type public.restaurant_status as enum ('ativo', 'bloqueado');
create type public.order_status as enum ('novo', 'em_preparo', 'pronto', 'entregue', 'cancelado');
create type public.product_tag as enum ('nenhuma', 'popular', 'novo', 'vegano', 'light', 'chef');

-- ============ RESTAURANTS ============
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  logo_url text,
  cor_primaria text not null default '#ea580c',
  cor_secundaria text not null default '#c2410c',
  cnpj text,
  telefone text,
  email_proprietario text,
  endereco text,
  cidade text,
  estado text,
  horario_abertura text default '08:00',
  horario_fechamento text default '22:00',
  dias_funcionamento text[] not null default array['seg','ter','qua','qui','sex','sab','dom'],
  informacoes_rodape text,
  mensagem_boas_vindas text,
  tempo_medio_preparo integer,
  plano public.restaurant_plan not null default 'basico',
  status public.restaurant_status not null default 'ativo',
  created_at timestamptz not null default now()
);

-- ============ USER ROLES ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, role, restaurant_id)
);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role);
$$;

create or replace function public.is_super_admin(_user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = 'super_admin');
$$;

create or replace function public.user_restaurant_id(_user_id uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select restaurant_id from public.user_roles
  where user_id = _user_id and role in ('restaurant_admin','cozinha')
  limit 1;
$$;

-- ============ FEATURES ============
create table public.features (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null unique references public.restaurants(id) on delete cascade,
  chamar_garcom boolean not null default true,
  pedido_direto boolean not null default false,
  painel_cozinha boolean not null default false,
  avaliacao boolean not null default false,
  taxa_servico boolean not null default false,
  percentual_taxa numeric(5,2) not null default 10
);

-- ============ CATEGORIES ============
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  nome text not null,
  icone text not null default 'salad',
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
create index on public.categories (restaurant_id, ordem);

-- ============ PRODUCTS ============
create table public.products (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  nome text not null,
  descricao text,
  preco numeric(10,2) not null default 0,
  foto_url text,
  tag public.product_tag not null default 'nenhuma',
  disponivel boolean not null default true,
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
create index on public.products (restaurant_id, category_id);

-- ============ TABLES ============
create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  numero integer not null,
  ativo boolean not null default true,
  qr_code_url text,
  created_at timestamptz not null default now(),
  unique (restaurant_id, numero)
);

-- ============ ORDER COUNTERS ============
create table public.order_counters (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  last_number integer not null default 0
);

-- ============ ORDERS ============
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.tables(id) on delete set null,
  numero_pedido integer not null,
  status public.order_status not null default 'novo',
  observacao_geral text,
  subtotal numeric(10,2) not null default 0,
  taxa numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  visualizado boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.orders (restaurant_id, status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  nome_produto text not null,
  preco_unitario numeric(10,2) not null,
  quantidade integer not null,
  observacao text,
  subtotal numeric(10,2) not null
);
create index on public.order_items (order_id);

-- ============ ATOMIC ORDER CREATION ============
create or replace function public.create_order(
  _restaurant_id uuid,
  _table_id uuid,
  _items jsonb,
  _observacao_geral text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_next int;
  v_order_id uuid;
  v_subtotal numeric(10,2) := 0;
  v_percent numeric(5,2) := 0;
  v_apply_fee boolean := false;
  v_taxa numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_status public.restaurant_status;
begin
  select status into v_status from public.restaurants where id = _restaurant_id;
  if v_status is null or v_status <> 'ativo' then
    raise exception 'Restaurante indisponível';
  end if;

  insert into public.order_counters (restaurant_id, last_number)
  values (_restaurant_id, 1)
  on conflict (restaurant_id) do update set last_number = public.order_counters.last_number + 1
  returning last_number into v_next;

  for v_item in select * from jsonb_array_elements(_items) loop
    v_subtotal := v_subtotal + (v_item->>'preco_unitario')::numeric * (v_item->>'quantidade')::int;
  end loop;

  select taxa_servico, percentual_taxa into v_apply_fee, v_percent
    from public.features where restaurant_id = _restaurant_id;
  if v_apply_fee then
    v_taxa := round(v_subtotal * v_percent / 100, 2);
  end if;
  v_total := v_subtotal + v_taxa;

  insert into public.orders (restaurant_id, table_id, numero_pedido, observacao_geral, subtotal, taxa, total)
  values (_restaurant_id, _table_id, v_next, _observacao_geral, v_subtotal, v_taxa, v_total)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(_items) loop
    insert into public.order_items (order_id, product_id, nome_produto, preco_unitario, quantidade, observacao, subtotal)
    values (
      v_order_id,
      nullif(v_item->>'product_id','')::uuid,
      v_item->>'nome_produto',
      (v_item->>'preco_unitario')::numeric,
      (v_item->>'quantidade')::int,
      v_item->>'observacao',
      (v_item->>'preco_unitario')::numeric * (v_item->>'quantidade')::int
    );
  end loop;

  return jsonb_build_object('order_id', v_order_id, 'numero_pedido', v_next, 'total', v_total);
end;
$$;

-- ============ RLS ============
alter table public.restaurants enable row level security;
alter table public.user_roles enable row level security;
alter table public.features enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_counters enable row level security;

-- Restaurants
create policy "public read active restaurants" on public.restaurants
  for select using (status = 'ativo' or public.is_super_admin(auth.uid()) or id = public.user_restaurant_id(auth.uid()));
create policy "super admin manage restaurants" on public.restaurants
  for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
create policy "restaurant admin update own" on public.restaurants
  for update using (id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
  with check (id = public.user_restaurant_id(auth.uid()));

-- User roles
create policy "super admin manage roles" on public.user_roles
  for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
create policy "user read own roles" on public.user_roles
  for select using (user_id = auth.uid());

-- Features
create policy "public read features of active" on public.features
  for select using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and (r.status='ativo' or public.is_super_admin(auth.uid()) or r.id = public.user_restaurant_id(auth.uid())))
  );
create policy "super admin manage features" on public.features
  for all using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

-- Categories
create policy "public read categories" on public.categories
  for select using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status='ativo')
    or restaurant_id = public.user_restaurant_id(auth.uid())
    or public.is_super_admin(auth.uid())
  );
create policy "admin manage categories" on public.categories
  for all using (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin') or public.is_super_admin(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin') or public.is_super_admin(auth.uid()));

-- Products
create policy "public read products" on public.products
  for select using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status='ativo')
    or restaurant_id = public.user_restaurant_id(auth.uid())
    or public.is_super_admin(auth.uid())
  );
create policy "admin manage products" on public.products
  for all using (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin') or public.is_super_admin(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin') or public.is_super_admin(auth.uid()));

-- Tables
create policy "public read tables" on public.tables
  for select using (
    exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status='ativo')
    or restaurant_id = public.user_restaurant_id(auth.uid())
    or public.is_super_admin(auth.uid())
  );
create policy "admin manage tables" on public.tables
  for all using (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin') or public.is_super_admin(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin') or public.is_super_admin(auth.uid()));

-- Orders
create policy "restaurant read own orders" on public.orders
  for select using (
    restaurant_id = public.user_restaurant_id(auth.uid())
    or public.is_super_admin(auth.uid())
  );
create policy "public insert orders via rpc only" on public.orders
  for insert with check (false); -- only via SECURITY DEFINER function
create policy "restaurant admin update orders" on public.orders
  for update using (restaurant_id = public.user_restaurant_id(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()));

create policy "restaurant read own order items" on public.order_items
  for select using (
    exists (select 1 from public.orders o where o.id = order_id and (o.restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid())))
  );
create policy "public insert items via rpc only" on public.order_items
  for insert with check (false);

-- Order counters: only via SECURITY DEFINER
create policy "no direct access counters" on public.order_counters
  for select using (public.is_super_admin(auth.uid()));

-- ============ REALTIME ============
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter table public.orders replica identity full;
alter table public.order_items replica identity full;

-- ============ STORAGE ============
insert into storage.buckets (id, name, public)
values ('restaurant-assets', 'restaurant-assets', true)
on conflict (id) do nothing;

create policy "public read restaurant assets" on storage.objects
  for select using (bucket_id = 'restaurant-assets');

create policy "admin upload restaurant assets" on storage.objects
  for insert with check (
    bucket_id = 'restaurant-assets'
    and (
      public.is_super_admin(auth.uid())
      or (split_part(name, '/', 1)::uuid = public.user_restaurant_id(auth.uid()))
    )
  );

create policy "admin update restaurant assets" on storage.objects
  for update using (
    bucket_id = 'restaurant-assets'
    and (
      public.is_super_admin(auth.uid())
      or (split_part(name, '/', 1)::uuid = public.user_restaurant_id(auth.uid()))
    )
  );

create policy "admin delete restaurant assets" on storage.objects
  for delete using (
    bucket_id = 'restaurant-assets'
    and (
      public.is_super_admin(auth.uid())
      or (split_part(name, '/', 1)::uuid = public.user_restaurant_id(auth.uid()))
    )
  );
