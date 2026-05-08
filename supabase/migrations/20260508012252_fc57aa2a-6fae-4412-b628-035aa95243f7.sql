
drop policy if exists "read restaurant assets" on storage.objects;
create policy "public read restaurant assets" on storage.objects for select
  using (bucket_id = 'restaurant-assets');
