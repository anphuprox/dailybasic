-- DailyBasic: bảng lưu dữ liệu đồng bộ, mỗi người dùng một dòng.
-- Chạy một lần trong Supabase → SQL Editor → New query → dán toàn bộ → Run.

create table if not exists public.user_state (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  device     text,
  updated_at timestamptz not null default now()
);

-- Bảo mật: mỗi người chỉ đọc/ghi được dòng của chính mình.
alter table public.user_state enable row level security;

drop policy if exists "own_select" on public.user_state;
drop policy if exists "own_insert" on public.user_state;
drop policy if exists "own_update" on public.user_state;
drop policy if exists "own_delete" on public.user_state;

create policy "own_select" on public.user_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own_insert" on public.user_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own_update" on public.user_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own_delete" on public.user_state
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Bật realtime để thiết bị khác thấy thay đổi ngay.
do $$
begin
  alter publication supabase_realtime add table public.user_state;
exception when duplicate_object then null;
end $$;
