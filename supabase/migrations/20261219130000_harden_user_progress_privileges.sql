-- Siết đặc quyền tối thiểu (Least Privilege) trên public.user_progress:
-- Thu hồi TRUNCATE, TRIGGER, REFERENCES khỏi authenticated (vì TRUNCATE trong Postgres không đi qua RLS).
revoke all on table public.user_progress from public, anon, authenticated;
grant select, insert, update, delete on table public.user_progress to authenticated;

alter table public.user_progress force row level security;

revoke all on function public.touch_user_progress_updated_at() from public, anon;
