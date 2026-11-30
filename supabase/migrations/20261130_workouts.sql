-- Lokami: training programs, workout logs, body measurements, private calendar feed tokens.
-- Run once in Supabase → SQL Editor (project "Lokami").
create table if not exists public.programs (id uuid primary key, space_id uuid not null references public.spaces(id) on delete cascade, created_by uuid default auth.uid() references auth.users(id) on delete set null,
  title text not null check (char_length(title) <= 120), start date not null, plan jsonb not null, active boolean not null default true,
  edited_at timestamptz not null default now(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz);
create table if not exists public.workout_logs (id text primary key, space_id uuid not null references public.spaces(id) on delete cascade, created_by uuid default auth.uid() references auth.users(id) on delete set null,
  program_id uuid not null references public.programs(id) on delete cascade, day date not null, workout text not null check (char_length(workout) <= 20), ex text not null check (char_length(ex) <= 80),
  sets jsonb not null default '[]', done boolean not null default false, note text check (char_length(note) <= 300),
  edited_at timestamptz not null default now(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz);
create index if not exists workout_logs_prog on public.workout_logs(program_id, ex);
do $$ declare t text; begin
  foreach t in array array['programs','workout_logs'] loop
    execute format('create index if not exists %1$s_space_updated on public.%1$s (space_id, updated_at)', t);
    execute format('drop trigger if exists %1$s_lww on public.%1$s; create trigger %1$s_lww before insert or update on public.%1$s for each row execute function public.lww_touch()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists %1$s_select on public.%1$s; create policy %1$s_select on public.%1$s for select to authenticated using (public.is_member(space_id))', t);
    execute format('drop policy if exists %1$s_insert on public.%1$s; create policy %1$s_insert on public.%1$s for insert to authenticated with check (public.is_member(space_id) and created_by = (select auth.uid()))', t);
    execute format('drop policy if exists %1$s_update on public.%1$s; create policy %1$s_update on public.%1$s for update to authenticated using (public.is_member(space_id)) with check (public.is_member(space_id))', t);
    begin execute format('alter publication supabase_realtime add table public.%1$s', t); exception when duplicate_object then null; end;
  end loop; end $$;
alter table public.health_logs add column if not exists chest numeric(5,1), add column if not exists waist numeric(5,1), add column if not exists arm numeric(5,1), add column if not exists thigh numeric(5,1);
create table if not exists public.calendar_tokens (user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade, token text not null unique default encode(gen_random_bytes(18), 'hex'), created_at timestamptz not null default now());
alter table public.calendar_tokens enable row level security;
drop policy if exists cal_own_select on public.calendar_tokens; create policy cal_own_select on public.calendar_tokens for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists cal_own_insert on public.calendar_tokens; create policy cal_own_insert on public.calendar_tokens for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists cal_own_delete on public.calendar_tokens; create policy cal_own_delete on public.calendar_tokens for delete to authenticated using (user_id = (select auth.uid()));
