
revoke execute on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke execute on function public.is_super_admin(uuid) from public, anon, authenticated;
revoke execute on function public.user_restaurant_id(uuid) from public, anon, authenticated;
revoke execute on function public.create_order(uuid, uuid, jsonb, text) from public, anon;
grant execute on function public.create_order(uuid, uuid, jsonb, text) to anon, authenticated;

drop policy if exists "public read restaurant assets" on storage.objects;
create policy "read restaurant assets" on storage.objects for select
  using (
    bucket_id = 'restaurant-assets' and (
      public.is_super_admin(auth.uid())
      or (storage.foldername(name))[2] = public.user_restaurant_id(auth.uid())::text
      or current_setting('request.method', true) is null
    )
  );
