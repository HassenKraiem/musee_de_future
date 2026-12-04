-- Musée des Futurs — Supabase schema (free tier). Safe to run more than once.
-- Supabase dashboard → SQL Editor → New query → paste → Run.

create table if not exists public.choice_events (
  id bigint generated always as identity primary key,
  room_id text not null check (room_id in ('sante', 'planete', 'espace', 'societe')),
  door_year int not null check (door_year in (2030, 2035, 2040)),
  prev_good boolean,
  choice text not null check (choice in ('A', 'B')),
  created_at timestamptz not null default now()
);

create table if not exists public.runs (
  id bigint generated always as identity primary key,
  room_id text not null check (room_id in ('sante', 'planete', 'espace', 'societe')),
  choices text[] not null check (array_length(choices, 1) = 3 and choices <@ array['A','B']),
  score int not null check (score between 0 and 3),
  ending_id text not null check (char_length(ending_id) < 40),
  created_at timestamptz not null default now()
);

-- Visitors (anon) can add and read rows, never change or delete them.
alter table public.choice_events enable row level security;
alter table public.runs enable row level security;

drop policy if exists "anon insert choices" on public.choice_events;
drop policy if exists "anon read choices"   on public.choice_events;
drop policy if exists "anon insert runs"    on public.runs;
drop policy if exists "anon read runs"      on public.runs;

create policy "anon insert choices" on public.choice_events for insert to anon with check (true);
create policy "anon read choices"   on public.choice_events for select to anon using (true);
create policy "anon insert runs"    on public.runs          for insert to anon with check (true);
create policy "anon read runs"      on public.runs          for select to anon using (true);

grant select, insert on public.choice_events to anon;
grant select, insert on public.runs to anon;

-- "X % des visiteurs ont choisi ce futur"
create or replace view public.choice_stats
with (security_invoker = true) as
select room_id, door_year, prev_good, choice, count(*) as total
from public.choice_events
group by room_id, door_year, prev_good, choice;

grant select on public.choice_stats to anon;

-- Live gallery: realtime updates on new endings
do $$
begin
  alter publication supabase_realtime add table public.runs;
exception when duplicate_object then null;
end $$;

-- Where a run was played: 'web' (the game), 'terminal' (curl version, see terminal/)
-- or 'mcp' (an AI assistant through the MCP server, see mcp/ and api/mcp.ts). Safe to run again.
alter table public.runs add column if not exists source text;
alter table public.runs drop constraint if exists runs_source_check;
alter table public.runs add constraint runs_source_check check (source in ('web', 'terminal', 'mcp'));
