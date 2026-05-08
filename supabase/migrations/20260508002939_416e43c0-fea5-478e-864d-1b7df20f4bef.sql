
create table public.waiter_calls (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  table_id uuid not null,
  status text not null default 'pendente',
  created_at timestamptz not null default now(),
  attended_at timestamptz
);
alter table public.waiter_calls enable row level security;

create policy "public insert waiter calls" on public.waiter_calls for insert
  with check (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status = 'ativo'));
create policy "restaurant read waiter calls" on public.waiter_calls for select
  using (restaurant_id = public.user_restaurant_id(auth.uid()) or public.is_super_admin(auth.uid()));
create policy "restaurant update waiter calls" on public.waiter_calls for update
  using (restaurant_id = public.user_restaurant_id(auth.uid()))
  with check (restaurant_id = public.user_restaurant_id(auth.uid()));

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  order_id uuid not null,
  nota int not null check (nota between 1 and 5),
  comentario text,
  created_at timestamptz not null default now(),
  unique(order_id)
);
alter table public.ratings enable row level security;

create policy "public insert ratings" on public.ratings for insert
  with check (exists (select 1 from public.orders o where o.id = order_id and o.restaurant_id = ratings.restaurant_id));
create policy "public read ratings active" on public.ratings for select
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.status = 'ativo')
         or restaurant_id = public.user_restaurant_id(auth.uid())
         or public.is_super_admin(auth.uid()));

alter publication supabase_realtime add table public.waiter_calls;
alter publication supabase_realtime add table public.ratings;
