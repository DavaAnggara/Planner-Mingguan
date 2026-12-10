-- Jalankan di Supabase → SQL Editor (sekali saja).

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  label text,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "langganan milik sendiri" on public.push_subscriptions;
create policy "langganan milik sendiri" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.planner_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tz text not null default 'Asia/Jakarta',
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.planner_reminders enable row level security;
drop policy if exists "jadwal milik sendiri" on public.planner_reminders;
create policy "jadwal milik sendiri" on public.planner_reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Penjadwal: panggil Edge Function setiap menit.
-- Aktifkan dulu ekstensi di Database → Extensions: pg_cron dan pg_net.
-- Ganti PROJECT_REF dan RAHASIA_CRON (harus sama dengan secret CRON_SECRET).
-- select cron.schedule('kirim-pengingat','* * * * *',$$
--   select net.http_post(
--     url:='https://PROJECT_REF.supabase.co/functions/v1/kirim-pengingat',
--     headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret','RAHASIA_CRON'),
--     body:='{}'::jsonb)
-- $$);
