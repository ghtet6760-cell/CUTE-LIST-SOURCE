-- PIXEL VAULT shared-device chat foundation
-- Apply through the GitHub Actions workflow: PIXEL VAULT Supabase Database Setup.
-- This schema deliberately requires Supabase Auth; do not disable RLS.

create table if not exists public.pv_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_label text not null default 'Android device',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.pv_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid references public.pv_devices(id) on delete set null,
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);

create index if not exists pv_messages_user_created_idx
  on public.pv_messages(user_id, created_at desc);

alter table public.pv_devices enable row level security;
alter table public.pv_messages enable row level security;

drop policy if exists "devices_select_own" on public.pv_devices;
create policy "devices_select_own" on public.pv_devices
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "devices_insert_own" on public.pv_devices;
create policy "devices_insert_own" on public.pv_devices
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "devices_update_own" on public.pv_devices;
create policy "devices_update_own" on public.pv_devices
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "messages_select_own" on public.pv_messages;
create policy "messages_select_own" on public.pv_messages
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "messages_insert_own" on public.pv_messages;
create policy "messages_insert_own" on public.pv_messages
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "messages_update_own" on public.pv_messages;
create policy "messages_update_own" on public.pv_messages
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "messages_delete_own" on public.pv_messages;
create policy "messages_delete_own" on public.pv_messages
  for delete to authenticated using (auth.uid() = user_id);

-- Enable Realtime for cross-device message updates in Database > Publications
-- (or add public.pv_messages to supabase_realtime if not already present).
