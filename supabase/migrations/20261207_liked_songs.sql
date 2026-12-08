-- Apply once in Supabase SQL Editor after setup.sql. Safe to re-run.
begin;
alter table public.users add column if not exists auth_user_id uuid
  unique references auth.users(id) on delete cascade;
alter table public.favorite_songs add column if not exists liked_at timestamptz;
alter table public.favorite_songs alter column liked_at set default now();
-- Existing likes have no known timestamp; keep them NULL rather than invent one.
commit;
