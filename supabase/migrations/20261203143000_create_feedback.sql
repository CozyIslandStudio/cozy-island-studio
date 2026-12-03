create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('bug', 'suggestion', 'feature', 'general')),
  summary text not null,
  details text not null default '',
  expected_outcome text not null default '',
  importance text not null check (importance in ('minor', 'useful', 'important')),
  screenshot_url text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.feedback enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on table public.feedback to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'feedback'
      and policyname = 'Anyone can submit feedback'
  ) then
    create policy "Anyone can submit feedback"
      on public.feedback
      for insert
      to anon, authenticated
      with check (true);
  end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'feedback-images',
  'feedback-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Anyone can upload feedback screenshots'
  ) then
    create policy "Anyone can upload feedback screenshots"
      on storage.objects
      for insert
      to anon, authenticated
      with check (bucket_id = 'feedback-images');
  end if;
end $$;

notify pgrst, 'reload schema';
