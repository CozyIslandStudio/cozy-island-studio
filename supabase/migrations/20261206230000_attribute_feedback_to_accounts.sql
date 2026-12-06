begin;

alter table public.feedback
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.feedback
  alter column user_id set default auth.uid();

create index if not exists feedback_user_id_idx on public.feedback (user_id);

drop policy if exists "Feedback attribution matches the session" on public.feedback;
create policy "Feedback attribution matches the session"
  on public.feedback
  as restrictive
  for insert
  to public
  with check (user_id is not distinct from (select auth.uid()));

commit;

notify pgrst, 'reload schema';
