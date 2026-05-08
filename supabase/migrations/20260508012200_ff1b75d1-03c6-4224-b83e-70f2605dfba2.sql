
-- ============== DROP ALL ==============
drop policy if exists "public read active restaurants" on public.restaurants;
drop policy if exists "restaurant admin update own" on public.restaurants;
drop policy if exists "super admin manage restaurants" on public.restaurants;

drop table if exists public.subscription_payments cascade;
drop table if exists public.waiter_calls cascade;
drop table if exists public.ratings cascade;
drop table if exists public.order_items cascade;
drop table if exists public.orders cascade;
drop table if exists public.order_counters cascade;
drop table if exists public.products cascade;
drop table if exists public.categories cascade;
drop table if exists public.tables cascade;
drop table if exists public.features cascade;
drop table if exists public.user_roles cascade;
drop table if exists public.profiles cascade;
drop table if exists public.notifications cascade;
drop table if exists public.activity_logs cascade;
drop table if exists public.subscriptions cascade;
drop table if exists public.restaurants cascade;

drop function if exists public.has_role(uuid, app_role) cascade;
drop function if exists public.is_super_admin(uuid) cascade;
drop function if exists public.user_restaurant_id(uuid) cascade;
drop function if exists public.create_order(uuid, uuid, jsonb, text) cascade;

drop type if exists public.app_role cascade;
drop type if exists public.order_status cascade;
drop type if exists public.product_tag cascade;
drop type if exists public.restaurant_plan cascade;
drop type if exists public.restaurant_status cascade;
drop type if exists public.payment_status cascade;
drop type if exists public.notification_type cascade;
drop type if exists public.subscription_status cascade;

-- ============== ENUMS ==============
create type public.app_role as enum ('super_admin','restaurant_admin','cozinha');
create type public.order_status as enum ('novo','em_preparo','pronto','entregue','cancelado');
create type public.product_tag as enum ('nenhuma','popular','novo','vegano','light','chef','promocao');
create type public.restaurant_plan as enum ('basico','completo');
create type public.restaurant_status as enum ('ativo','bloqueado');
create type public.notification_type as enum ('chamar_garcom','pedir_conta','pedido_novo','pedido_cancelado');
create type public.subscription_status as enum ('trialing','active','past_due','canceled','incomplete');

-- ============== RESTAURANTS ==============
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
  mensagem_boas_vindas text,
  informacoes_rodape text,
  plano public.restaurant_plan not null default 'basico',
  status public.restaurant_status not null default 'ativo',
  created_at timestamptz not null default now()
);

-- ============== FEATURES ==============
create table public.features (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null unique references public.restaurants(id) on delete cascade,
  chamar_garcom boolean not null default true,
  pedir_conta boolean not null default true,
  pedido_direto boolean not null default false,
  painel_cozinha boolean not null default false,
  avaliacao boolean not null default false,
  taxa_servico boolean not null default false,
  percentual_taxa numeric(5,2) not null default 10
);

-- ============== PROFILES (vincula auth.users -> restaurant + role) ==============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  role public.app_role not null,
  nome text,
  email text,
  created_at timestamptz not null default now()
);

-- ============== CATEGORIES ==============
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  nome text not null,
  icone text not null default 'utensils',
  ordem int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.categories(restaurant_id);

-- ============== PRODUCTS ==============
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
  ordem int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.products(restaurant_id);
create index on public.products(category_id);

-- ============== TABLES ==============
create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  numero int not null,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, numero)
);

-- ============== ORDER COUNTERS ==============
create table public.order_counters (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  last_number int not null default 0
);

-- ============== ORDERS ==============
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid references public.tables(id) on delete set null,
  numero_pedido int not null,
  status public.order_status not null default 'novo',
  observacao_geral text,
  subtotal numeric(10,2) not null default 0,
  taxa numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);
create index on public.orders(restaurant_id, status);
create index on public.orders(restaurant_id, created_at desc);

-- ============== ORDER ITEMS ==============
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  nome_produto text not null,
  preco_unitario numeric(10,2) not null,
  quantidade int not null,
  observacao text,
  subtotal numeric(10,2) not null
);
create index on public.order_items(order_id);

-- ============== NOTIFICATIONS ==============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  type public.notification_type not null,
  table_id uuid references public.tables(id) on delete set null,
  message text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications(restaurant_id, read, created_at desc);

-- ============== ACTIVITY LOGS ==============
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  user_id uuid,
  action text not null,
  entity_type text,
  entity_id uuid,
  created_at timestamptz not null default now()
);

-- ============== SUBSCRIPTIONS (preparação Stripe) ==============
create table public.subscriptions (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  status public.subscription_status not null default 'trialing'
);

-- ============== SECURITY DEFINER FUNCTIONS ==============
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = _user_id and role = _role)
$$;

create or replace function public.is_super_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = _user_id and role = 'super_admin')
$$;

create or replace function public.user_restaurant_id(_user_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select restaurant_id from public.profiles where id = _user_id limit 1
$$;

-- ============== CREATE ORDER RPC ==============
create or replace function public.create_order(
  _restaurant_id uuid, _table_id uuid, _items jsonb, _observacao_geral text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_next int; v_order_id uuid; v_subtotal numeric(10,2) := 0;
  v_percent numeric(5,2) := 0; v_apply_fee boolean := false; v_taxa numeric(10,2) := 0;
  v_total numeric(10,2) := 0; v_item jsonb;
  v_status public.restaurant_status; v_plano public.restaurant_plan;
  v_pedido_direto boolean;
begin
  select status, plano into v_status, v_plano from public.restaurants where id = _restaurant_id;
  if v_status is null or v_status <> 'ativo' then
    raise exception 'Restaurante indisponível';
  end if;
  select pedido_direto into v_pedido_direto from public.features where restaurant_id = _restaurant_id;
  if v_plano = 'basico' or coalesce(v_pedido_direto, false) = false then
    raise exception 'Pedidos diretos não habilitados';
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
  if v_apply_fee then v_taxa := round(v_subtotal * v_percent / 100, 2); end if;
  v_total := v_subtotal + v_taxa;

  insert into public.orders (restaurant_id, table_id, numero_pedido, observacao_geral, subtotal, taxa, total)
  values (_restaurant_id, _table_id, v_next, _observacao_geral, v_subtotal, v_taxa, v_total)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(_items) loop
    insert into public.order_items (order_id, product_id, nome_produto, preco_unitario, quantidade, observacao, subtotal)
    values (v_order_id, nullif(v_item->>'product_id','')::uuid, v_item->>'nome_produto',
      (v_item->>'preco_unitario')::numeric, (v_item->>'quantidade')::int, v_item->>'observacao',
      (v_item->>'preco_unitario')::numeric * (v_item->>'quantidade')::int);
  end loop;

  insert into public.notifications (restaurant_id, type, table_id, message)
  values (_restaurant_id, 'pedido_novo', _table_id, 'Pedido #' || v_next);

  return jsonb_build_object('order_id', v_order_id, 'numero_pedido', v_next, 'total', v_total);
end; $$;

-- ============== ENABLE RLS ==============
alter table public.restaurants enable row level security;
alter table public.features enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_counters enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.subscriptions enable row level security;

-- ============== POLICIES ==============
-- restaurants
create policy "public read active restaurants" on public.restaurants for select
  using (status = 'ativo' or public.is_super_admin(auth.uid()) or id = public.user_restaurant_id(auth.uid()));
create policy "super admin manage restaurants" on public.restaurants for all
  using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
create policy "restaurant admin update own" on public.restaurants for update
  using (id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
  with check (id = public.user_restaurant_id(auth.uid()));

-- features
create policy "public read features active" on public.features for select
  using (exists (select 1 from public.restaurants r where r.id = features.restaurant_id
    and (r.status = 'ativo' or public.is_super_admin(auth.uid()) or r.id = public.user_restaurant_id(auth.uid()))));
create policy "super admin manage features" on public.features for all
  using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
create policy "restaurant admin update features" on public.features for update
  using (restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()));

-- profiles
create policy "user read own profile" on public.profiles for select using (id = auth.uid());
create policy "super admin manage profiles" on public.profiles for all
  using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));

-- categories
create policy "public read categories" on public.categories for select
  using (exists (select 1 from public.restaurants r where r.id = categories.restaurant_id and r.status = 'ativo')
    or restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()));
create policy "admin manage categories" on public.categories for all
  using ((restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
    or public.is_super_admin(auth.uid()))
  with check ((restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
    or public.is_super_admin(auth.uid()));

-- products
create policy "public read products" on public.products for select
  using (exists (select 1 from public.restaurants r where r.id = products.restaurant_id and r.status = 'ativo')
    or restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()));
create policy "admin manage products" on public.products for all
  using ((restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
    or public.is_super_admin(auth.uid()))
  with check ((restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
    or public.is_super_admin(auth.uid()));

-- tables
create policy "public read tables" on public.tables for select
  using (exists (select 1 from public.restaurants r where r.id = tables.restaurant_id and r.status = 'ativo')
    or restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()));
create policy "admin manage tables" on public.tables for all
  using ((restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
    or public.is_super_admin(auth.uid()))
  with check ((restaurant_id = public.user_restaurant_id(auth.uid()) and public.has_role(auth.uid(),'restaurant_admin'))
    or public.is_super_admin(auth.uid()));

-- orders
create policy "restaurant read own orders" on public.orders for select
  using (restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()));
create policy "restaurant update orders" on public.orders for update
  using (restaurant_id = public.user_restaurant_id(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()));
create policy "public insert orders blocked" on public.orders for insert with check (false);

-- order items
create policy "restaurant read order items" on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_items.order_id
    and (o.restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()))));
create policy "public insert order items blocked" on public.order_items for insert with check (false);

-- order_counters
create policy "super admin read counters" on public.order_counters for select using (public.is_super_admin(auth.uid()));

-- notifications
create policy "restaurant read notifications" on public.notifications for select
  using (restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()));
create policy "restaurant update notifications" on public.notifications for update
  using (restaurant_id = public.user_restaurant_id(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()));
create policy "public insert notifications" on public.notifications for insert
  with check (exists (select 1 from public.restaurants r where r.id = notifications.restaurant_id and r.status = 'ativo'));

-- activity_logs
create policy "super admin read logs" on public.activity_logs for select using (public.is_super_admin(auth.uid()));
create policy "restaurant read own logs" on public.activity_logs for select
  using (restaurant_id = public.user_restaurant_id(auth.uid()));

-- subscriptions
create policy "super admin manage subscriptions" on public.subscriptions for all
  using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
create policy "restaurant read own subscription" on public.subscriptions for select
  using (restaurant_id = public.user_restaurant_id(auth.uid()));

-- ============== STORAGE BUCKET ==============
insert into storage.buckets (id, name, public)
values ('restaurant-assets', 'restaurant-assets', true)
on conflict (id) do nothing;

drop policy if exists "public read restaurant assets" on storage.objects;
drop policy if exists "admin write restaurant assets" on storage.objects;
drop policy if exists "admin update restaurant assets" on storage.objects;
drop policy if exists "admin delete restaurant assets" on storage.objects;

create policy "public read restaurant assets" on storage.objects for select
  using (bucket_id = 'restaurant-assets');
create policy "admin write restaurant assets" on storage.objects for insert to authenticated
  with check (bucket_id = 'restaurant-assets'
    and (public.is_super_admin(auth.uid())
      or (storage.foldername(name))[2] = public.user_restaurant_id(auth.uid())::text));
create policy "admin update restaurant assets" on storage.objects for update to authenticated
  using (bucket_id = 'restaurant-assets'
    and (public.is_super_admin(auth.uid())
      or (storage.foldername(name))[2] = public.user_restaurant_id(auth.uid())::text));
create policy "admin delete restaurant assets" on storage.objects for delete to authenticated
  using (bucket_id = 'restaurant-assets'
    and (public.is_super_admin(auth.uid())
      or (storage.foldername(name))[2] = public.user_restaurant_id(auth.uid())::text));

-- ============== REALTIME ==============
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.notifications;
