-- TrackX Database Schema for Supabase (Postgres + Auth + Realtime)
-- Run this SQL in your Supabase SQL Editor.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROJECTS TABLE
create table if not exists public.projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  api_key text not null unique default ('tx_' || replace(uuid_generate_v4()::text, '-', '')),
  tracking_enabled boolean not null default true,
  retention_days integer not null default 30,
  alert_email text,
  created_at timestamptz not null default now()
);

create index if not exists idx_projects_user_id on public.projects(user_id);
create index if not exists idx_projects_api_key on public.projects(api_key);

-- 2. ISSUES TABLE (Grouped Errors)
create table if not exists public.issues (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  fingerprint text not null,
  title text not null,
  message text not null,
  stack text,
  type text not null check (type in ('js_error', 'native_crash', 'api_error', 'ui_error')),
  platform text not null default 'unknown',
  count integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  status text not null default 'unresolved' check (status in ('unresolved', 'resolved', 'ignored')),
  unique (project_id, fingerprint)
);

create index if not exists idx_issues_project_id on public.issues(project_id);
create index if not exists idx_issues_last_seen on public.issues(project_id, last_seen desc);
create index if not exists idx_issues_status on public.issues(project_id, status);

-- 3. EVENTS TABLE (Individual Occurrences)
create table if not exists public.events (
  id uuid primary key default uuid_generate_v4(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id text,
  device text,
  os text,
  app_version text,
  screen text,
  platform text not null default 'unknown',
  breadcrumbs jsonb default '[]'::jsonb,
  logs jsonb default '[]'::jsonb,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_events_issue_id on public.events(issue_id);
create index if not exists idx_events_project_created on public.events(project_id, created_at desc);
create index if not exists idx_events_screen on public.events(project_id, screen);
create index if not exists idx_events_platform on public.events(project_id, platform);

-- 4. LOGS TABLE (Live Logs)
create table if not exists public.logs (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  level text not null check (level in ('info', 'warn', 'error', 'debug')),
  message text not null,
  screen text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_logs_project_id on public.logs(project_id);
create index if not exists idx_logs_created_at on public.logs(created_at desc);
create index if not exists idx_logs_project_created on public.logs(project_id, created_at desc);

-- 5. HEARTBEATS TABLE (Uptime & Wakeup Monitoring)
create table if not exists public.heartbeats (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  status text not null default 'up' check (status in ('up', 'down')),
  app_version text,
  latency_ms integer default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_heartbeats_project_created on public.heartbeats(project_id, created_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.projects enable row level security;
alter table public.issues enable row level security;
alter table public.events enable row level security;
alter table public.logs enable row level security;
alter table public.heartbeats enable row level security;

-- Projects: Users can only CRUD their own projects
create policy "Users can view own projects"
  on public.projects for select
  using (auth.uid() = user_id);

create policy "Users can create own projects"
  on public.projects for insert
  with check (auth.uid() = user_id);

create policy "Users can update own projects"
  on public.projects for update
  using (auth.uid() = user_id);

create policy "Users can delete own projects"
  on public.projects for delete
  using (auth.uid() = user_id);

-- Issues: Users can view/update/delete issues belonging to their projects
create policy "Users can view issues of own projects"
  on public.issues for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = issues.project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update issues of own projects"
  on public.issues for update
  using (
    exists (
      select 1 from public.projects p
      where p.id = issues.project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete issues of own projects"
  on public.issues for delete
  using (
    exists (
      select 1 from public.projects p
      where p.id = issues.project_id and p.user_id = auth.uid()
    )
  );

-- Events: Users can view events belonging to their projects
create policy "Users can view events of own projects"
  on public.events for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = events.project_id and p.user_id = auth.uid()
    )
  );

-- Logs: Users can view/delete logs belonging to their projects
create policy "Users can view logs of own projects"
  on public.logs for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = logs.project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete logs of own projects"
  on public.logs for delete
  using (
    exists (
      select 1 from public.projects p
      where p.id = logs.project_id and p.user_id = auth.uid()
    )
  );

-- Heartbeats: Users can view heartbeats belonging to their projects
create policy "Users can view heartbeats of own projects"
  on public.heartbeats for select
  using (
    exists (
      select 1 from public.projects p
      where p.id = heartbeats.project_id and p.user_id = auth.uid()
    )
  );

-- ============================================================================
-- GRANTS & REALTIME PUBLICATION
-- ============================================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;

-- Enable Supabase Realtime for logs, issues, and heartbeats
alter publication supabase_realtime add table public.logs;
alter publication supabase_realtime add table public.issues;
alter publication supabase_realtime add table public.heartbeats;

