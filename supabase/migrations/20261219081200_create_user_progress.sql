-- Bảng lưu tiến độ học tập đa thiết bị của NopoChin (mỗi người học 1 dòng JSONB, cô lập bằng RLS).
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  revision bigint not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now(),
  constraint state_is_object check (jsonb_typeof(state) = 'object'),
  constraint state_max_size check (octet_length(state::text) <= 2097152)
);

create or replace function public.touch_user_progress_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists trg_user_progress_updated_at on public.user_progress;
create trigger trg_user_progress_updated_at
  before insert or update on public.user_progress
  for each row
  execute function public.touch_user_progress_updated_at();

alter table public.user_progress enable row level security;

revoke all on table public.user_progress from public, anon;
grant select, insert, update, delete on table public.user_progress to authenticated;

create policy "user_progress_select_own"
  on public.user_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_progress_insert_own"
  on public.user_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_progress_update_own"
  on public.user_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_progress_delete_own"
  on public.user_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
