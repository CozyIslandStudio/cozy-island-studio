begin;

create table public.cozy_account_deletions (
  user_id uuid primary key,
  lease_id uuid,
  lease_until timestamptz,
  completed boolean not null default false
);
revoke all on public.cozy_account_deletions from public, anon, authenticated;

create function public.cozy_account_writable()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cozy-account-deletion:' || current_user_id::text, 0));
  return exists (select 1 from auth.users where auth.users.id = current_user_id)
    and not exists (select 1 from public.cozy_account_deletions where user_id = current_user_id);
end;
$$;
revoke all on function public.cozy_account_writable() from public, anon, authenticated;
grant execute on function public.cozy_account_writable() to authenticated;

create policy "Deleting accounts cannot upload objects"
  on storage.objects as restrictive for insert to authenticated
  with check (public.cozy_account_writable());
create policy "Deleting accounts cannot update objects"
  on storage.objects as restrictive for update to authenticated
  using (public.cozy_account_writable()) with check (public.cozy_account_writable());
create policy "Deleting accounts cannot delete objects"
  on storage.objects as restrictive for delete to authenticated
  using (public.cozy_account_writable());
create policy "Deleting accounts cannot submit feedback"
  on public.feedback as restrictive for insert to authenticated
  with check (public.cozy_account_writable());

create or replace function public.save_cozy_studio_document(
  p_document_key text,
  p_content jsonb,
  p_expected_revision bigint
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_revision bigint;
begin
  if current_user_id is null or not public.cozy_account_writable() then
    raise exception 'This account cannot save studio data.' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'An expected revision of zero or greater is required.' using errcode = '22023';
  end if;
  if p_document_key is null or p_content is null then
    raise exception 'A document key and content are required.' using errcode = '22023';
  end if;

  if p_expected_revision = 0 then
    insert into public.cozy_studio_documents (user_id, document_key, content)
    values (current_user_id, p_document_key, p_content)
    on conflict (user_id, document_key) do nothing
    returning revision into new_revision;
  else
    update public.cozy_studio_documents
    set content = p_content, revision = revision + 1, updated_at = now()
    where user_id = current_user_id and document_key = p_document_key
      and revision = p_expected_revision
    returning revision into new_revision;
  end if;
  if new_revision is null then
    raise exception 'Studio document changed on another device. Reload before saving.' using errcode = '40001';
  end if;
  return new_revision;
end;
$$;

create function public.cozy_deletion_status()
returns text
language sql
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null then null
    when exists (select 1 from public.cozy_account_deletions where user_id = auth.uid()) then 'pending'
    when exists (select 1 from auth.users where id = auth.uid()) then null
    when exists (
      select 1 from storage.objects o
      where o.owner_id = auth.uid()::text
        or (o.bucket_id = 'cozy-studio-user-images' and pg_catalog.split_part(o.name, '/', 1) = auth.uid()::text)
    ) then 'pending'
    else 'completed'
  end;
$$;
revoke all on function public.cozy_deletion_status() from public, anon, authenticated;
grant execute on function public.cozy_deletion_status() to authenticated;

create function public.cozy_begin_deletion(p_user_id uuid, p_lease_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  acquired uuid;
begin
  if p_user_id is null or p_lease_id is null then
    raise exception 'A user and lease are required.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cozy-account-deletion:' || p_user_id::text, 0));
  insert into public.cozy_account_deletions (user_id, lease_id, lease_until)
  values (p_user_id, p_lease_id, now() + interval '15 minutes')
  on conflict (user_id) do update
  set lease_id = excluded.lease_id, lease_until = excluded.lease_until
  where not public.cozy_account_deletions.completed
    and (public.cozy_account_deletions.lease_until is null or public.cozy_account_deletions.lease_until < now())
  returning lease_id into acquired;
  return acquired = p_lease_id;
end;
$$;
revoke all on function public.cozy_begin_deletion(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cozy_begin_deletion(uuid, uuid) to service_role;

create function public.cozy_deletion_objects(p_user_id uuid, p_lease_id uuid)
returns table (object_id uuid, bucket text, path text, owner text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.cozy_account_deletions
    where user_id = p_user_id and lease_id = p_lease_id
      and lease_until > now() and not completed
  ) then raise exception 'Deletion lease is unavailable.'; end if;
  if exists (
    select 1 from storage.objects
    where owner_id = p_user_id::text
      and bucket_id not in ('feedback-images', 'cozy-studio-user-images')
  ) then raise exception 'Account owns objects outside the studio buckets.'; end if;
  return query
    select o.id, o.bucket_id, o.name, o.owner_id
    from storage.objects o
    where o.owner_id = p_user_id::text
      or (o.bucket_id = 'cozy-studio-user-images' and pg_catalog.split_part(o.name, '/', 1) = p_user_id::text)
    order by o.bucket_id, o.name
    limit 100;
end;
$$;
revoke all on function public.cozy_deletion_objects(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cozy_deletion_objects(uuid, uuid) to service_role;

create function public.cozy_retain_feedback_image(
  p_user_id uuid, p_lease_id uuid, p_object_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  original_path text;
  destination_path text := 'retained/' || p_object_id::text;
  old_suffix text;
begin
  if not exists (
    select 1 from public.cozy_account_deletions
    where user_id = p_user_id and lease_id = p_lease_id
      and lease_until > now() and not completed
  ) then raise exception 'Deletion lease is unavailable.'; end if;
  select name into original_path from storage.objects
  where id = p_object_id and bucket_id = 'feedback-images' and owner_id = p_user_id::text;
  if original_path is null or original_path !~ '^[a-zA-Z0-9._-]+$' then
    raise exception 'Feedback image path cannot be safely retained.';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'feedback-images' and name = destination_path and owner_id is null
  ) then raise exception 'Retained feedback image is unavailable.'; end if;
  old_suffix := '/storage/v1/object/public/feedback-images/' || original_path;
  update public.feedback
  set screenshot_url = pg_catalog.left(screenshot_url, pg_catalog.length(screenshot_url) - pg_catalog.length(original_path)) || destination_path
  where pg_catalog.right(screenshot_url, pg_catalog.length(old_suffix)) = old_suffix;
end;
$$;
revoke all on function public.cozy_retain_feedback_image(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.cozy_retain_feedback_image(uuid, uuid, uuid) to service_role;

create function public.cozy_finish_deletion(p_user_id uuid, p_lease_id uuid, p_completed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_completed and (
    exists (select 1 from auth.users where id = p_user_id)
    or exists (
      select 1 from storage.objects o
      where o.owner_id = p_user_id::text
        or (o.bucket_id = 'cozy-studio-user-images' and pg_catalog.split_part(o.name, '/', 1) = p_user_id::text)
    )
  ) then raise exception 'Account or account images still exist.'; end if;
  if p_completed then
    delete from public.cozy_account_deletions
    where user_id = p_user_id and lease_id = p_lease_id and lease_until > now() and not completed;
  else
    update public.cozy_account_deletions
    set lease_id = null, lease_until = null
    where user_id = p_user_id and lease_id = p_lease_id and lease_until > now() and not completed;
  end if;
  if not found then raise exception 'Deletion lease is unavailable.'; end if;
end;
$$;
revoke all on function public.cozy_finish_deletion(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.cozy_finish_deletion(uuid, uuid, boolean) to service_role;

notify pgrst, 'reload schema';
commit;
