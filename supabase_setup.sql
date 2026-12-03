-- Jalankan seluruh SQL ini di Supabase Dashboard > SQL Editor.
-- Tabel menyimpan satu snapshot planner per akun yang sedang login.
create table if not exists public.planner_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.planner_data enable row level security;

drop policy if exists "Users can read own planner" on public.planner_data;
create policy "Users can read own planner"
  on public.planner_data for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own planner" on public.planner_data;
create policy "Users can insert own planner"
  on public.planner_data for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own planner" on public.planner_data;
create policy "Users can update own planner"
  on public.planner_data for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.planner_data to authenticated;

-- Aktifkan Realtime agar perubahan dari perangkat lain segera diterima.
alter publication supabase_realtime add table public.planner_data;
