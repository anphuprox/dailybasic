-- DailyBasic: cấu trúc database trên Supabase.
-- Chạy được nhiều lần: Supabase → SQL Editor → New query → dán toàn bộ → Run.

-------------------------------------------------------------------------------
-- 1. Danh sách email được phép dùng app
--    Không có policy nào: không ai đọc/sửa được danh sách qua API (kể cả người đã đăng nhập).
--    Chỉ sửa trong SQL Editor hoặc Table Editor của Supabase.
-------------------------------------------------------------------------------
create table if not exists public.allowed_emails (
  email      text primary key check (email = lower(email)),
  note       text,
  created_at timestamptz not null default now()
);
alter table public.allowed_emails enable row level security;
revoke all on public.allowed_emails from anon, authenticated;

-- Người đang đăng nhập có nằm trong danh sách không?
create or replace function public.is_allowed()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.allowed_emails a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;

-------------------------------------------------------------------------------
-- 2. Dữ liệu đồng bộ: mỗi người dùng một dòng
-------------------------------------------------------------------------------
create table if not exists public.user_state (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  device     text,
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;

-- Chỉ chủ dữ liệu VÀ có trong danh sách được phép mới đọc/ghi được.
drop policy if exists "own_select" on public.user_state;
drop policy if exists "own_insert" on public.user_state;
drop policy if exists "own_update" on public.user_state;
drop policy if exists "own_delete" on public.user_state;

create policy "own_select" on public.user_state for select to authenticated
  using ((select auth.uid()) = user_id and (select public.is_allowed()));
create policy "own_insert" on public.user_state for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.is_allowed()));
create policy "own_update" on public.user_state for update to authenticated
  using ((select auth.uid()) = user_id and (select public.is_allowed()))
  with check ((select auth.uid()) = user_id and (select public.is_allowed()));
create policy "own_delete" on public.user_state for delete to authenticated
  using ((select auth.uid()) = user_id and (select public.is_allowed()));

-- Realtime: thiết bị khác thấy thay đổi ngay
do $$
begin
  alter publication supabase_realtime add table public.user_state;
exception when duplicate_object then null;
end $$;

-------------------------------------------------------------------------------
-- Thêm / xoá email được phép (chạy riêng, KHÔNG lưu email vào file này):
--   insert into public.allowed_emails (email, note) values (lower('ban@example.com'), 'Tài khoản chính');
--   delete from public.allowed_emails where email = lower('ban@example.com');
--   select * from public.allowed_emails;
-------------------------------------------------------------------------------
