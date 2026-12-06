begin;

create table public.cozy_studio_documents (
  user_id uuid not null references auth.users(id) on delete cascade,
  document_key text not null check (document_key in (
    'island_lore',
    'island_versions',
    'island_draft',
    'farm_handbook',
    'community_center',
    'island_scrapbook',
    'farm_scrapbook'
  )),
  content jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, document_key)
);

alter table public.cozy_studio_documents enable row level security;

grant usage on schema public to authenticated;
revoke all on public.cozy_studio_documents from public, anon, authenticated;
grant select on public.cozy_studio_documents to authenticated;

create policy "Users can read their own studio documents"
  on public.cozy_studio_documents
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create function public.save_cozy_studio_document(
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
  if current_user_id is null then
    raise exception 'Sign in to save studio data.' using errcode = '42501';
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
    set content = p_content,
        revision = revision + 1,
        updated_at = now()
    where user_id = current_user_id
      and document_key = p_document_key
      and revision = p_expected_revision
    returning revision into new_revision;
  end if;

  if new_revision is null then
    raise exception 'Studio document changed on another device. Reload before saving.'
      using errcode = '40001';
  end if;
  return new_revision;
end;
$$;

revoke all on function public.save_cozy_studio_document(text, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.save_cozy_studio_document(text, jsonb, bigint) to authenticated;

insert into storage.buckets (id, name, public)
values ('cozy-studio-user-images', 'cozy-studio-user-images', false);

create policy "Studio image access is restricted to the owner"
  on storage.objects
  as restrictive
  for all
  to public
  using (
    bucket_id <> 'cozy-studio-user-images'
    or (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id <> 'cozy-studio-user-images'
    or (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can read their own studio images"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'cozy-studio-user-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload their own studio images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'cozy-studio-user-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update their own studio images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'cozy-studio-user-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'cozy-studio-user-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own studio images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'cozy-studio-user-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

notify pgrst, 'reload schema';
commit;
