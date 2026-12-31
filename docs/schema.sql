-- CRM — generic Postgres / Supabase schema design
-- Design artifact for the portfolio project. Fictional demo only:
-- no real credentials, tenants, or business data. Apply in a fresh
-- Supabase/Postgres project if you wire the frontend to a backend.

create extension if not exists pgcrypto;

-- ---------- Identity, teams, roles ----------
create table teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

create table profiles (
  id          uuid primary key,              -- matches auth user id
  team_id     uuid references teams(id),
  full_name   text not null,
  email       text not null unique,
  role        text not null default 'member'
              check (role in ('admin','manager','member','viewer')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- Core CRM entities ----------
create table companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  industry    text,
  city        text,
  employees   int check (employees >= 0),
  status      text not null default 'prospect'
              check (status in ('prospect','customer','churned')),
  owner_id    uuid references profiles(id),
  custom      jsonb not null default '{}'::jsonb,   -- custom-field values
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table contacts (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid references companies(id) on delete set null,
  full_name    text not null,
  job_title    text,
  email        text,
  lifecycle    text not null default 'lead'
               check (lifecycle in ('lead','mql','sql','customer')),
  owner_id     uuid references profiles(id),
  custom       jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table pipeline_stages (
  id           text primary key,             -- e.g. 'prospecting'
  label        text not null,
  probability  numeric(4,3) not null check (probability between 0 and 1),
  sort_order   int not null,
  is_closed    boolean not null default false
);

insert into pipeline_stages (id, label, probability, sort_order, is_closed) values
  ('prospecting',   'Prospecting',   0.10, 1, false),
  ('qualification', 'Qualification', 0.25, 2, false),
  ('proposal',      'Proposal',      0.50, 3, false),
  ('negotiation',   'Negotiation',   0.75, 4, false),
  ('won',           'Won',           1.00, 5, true),
  ('lost',          'Lost',          0.00, 6, true);

create table deals (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  company_id   uuid not null references companies(id),
  contact_id   uuid references contacts(id) on delete set null,
  owner_id     uuid references profiles(id),
  stage_id     text not null references pipeline_stages(id),
  value_cents  bigint not null default 0 check (value_cents >= 0),
  expected_close date,
  closed_at    timestamptz,
  custom       jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index deals_stage_idx   on deals(stage_id);
create index deals_owner_idx   on deals(owner_id);
create index deals_company_idx on deals(company_id);

-- Weighted forecast as a view: the SQL behind the dashboard KPI.
create view deal_forecast as
select d.id, d.title, d.owner_id, d.stage_id, d.value_cents,
       round(d.value_cents * s.probability) as weighted_cents
from deals d join pipeline_stages s on s.id = d.stage_id
where not s.is_closed;

-- Funnel: deals that reached each stage (lost excluded; stage-at-loss
-- would need a stage_history table — see roadmap in README).
create table deal_stage_history (
  id         uuid primary key default gen_random_uuid(),
  deal_id    uuid not null references deals(id) on delete cascade,
  from_stage text references pipeline_stages(id),
  to_stage   text not null references pipeline_stages(id),
  changed_by uuid references profiles(id),
  changed_at timestamptz not null default now()
);

create table tasks (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  owner_id   uuid references profiles(id),
  deal_id    uuid references deals(id) on delete set null,
  priority   text not null default 'medium' check (priority in ('low','medium','high')),
  due_at     timestamptz,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);

create table activities (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references profiles(id),
  entity_type text not null,               -- company | contact | deal | task
  entity_id   uuid not null,
  kind        text not null,               -- stage_change | call | email | note | import
  summary     text not null,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- ---------- Quotes & products ----------
create table products (
  id          uuid primary key default gen_random_uuid(),
  sku         text unique,
  name        text not null,
  price_cents bigint not null default 0,
  tax_rate    numeric(5,4) not null default 0,
  is_active   boolean not null default true
);

create table quotes (
  id          uuid primary key default gen_random_uuid(),
  deal_id     uuid not null references deals(id),
  status      text not null default 'draft'
              check (status in ('draft','sent','accepted','rejected','expired')),
  valid_until date,
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now()
);

create table quote_items (
  id               uuid primary key default gen_random_uuid(),
  quote_id         uuid not null references quotes(id) on delete cascade,
  product_id       uuid references products(id),
  description      text not null,
  quantity         int not null default 1 check (quantity > 0),
  unit_price_cents bigint not null default 0
);

-- ---------- Platform: automations, API, webhooks, templates ----------
create table automation_rules (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  trigger    jsonb not null,   -- {"event":"deal.stage_changed","to":"won"}
  conditions jsonb not null default '[]'::jsonb,
  actions    jsonb not null,   -- [{"type":"create_task", ...}]
  is_enabled boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table automation_runs (
  id        uuid primary key default gen_random_uuid(),
  rule_id   uuid not null references automation_rules(id) on delete cascade,
  status    text not null check (status in ('success','failed','skipped')),
  detail    jsonb not null default '{}'::jsonb,
  ran_at    timestamptz not null default now()
);

create table api_keys (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  key_hash    text not null,             -- store a hash, never the raw key
  scopes      text[] not null default '{}',
  created_by  uuid references profiles(id),
  last_used_at timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);

create table webhooks (
  id         uuid primary key default gen_random_uuid(),
  url        text not null,
  events     text[] not null,            -- deal.created, deal.stage_changed, ...
  secret_hash text not null,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table email_templates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  subject    text not null,
  body       text not null,              -- supports {{contact.name}} merge fields
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table custom_field_defs (
  id          uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('company','contact','deal')),
  key         text not null,
  label       text not null,
  field_type  text not null check (field_type in ('text','number','date','select','boolean')),
  options     jsonb,
  unique (entity_type, key)
);

-- ---------- Row Level Security (examples) ----------
alter table companies enable row level security;
alter table contacts  enable row level security;
alter table deals     enable row level security;
alter table tasks     enable row level security;

-- Helper: current user's role/team from profiles.
create or replace function current_profile()
returns profiles language sql stable as $$
  select * from profiles where id = auth.uid()
$$;

-- Admins/managers see everything; members see their own + team records.
create policy deals_select on deals for select using (
  (select role from current_profile()) in ('admin','manager')
  or owner_id = auth.uid()
  or owner_id in (select id from profiles
                  where team_id = (select team_id from current_profile()))
);

create policy deals_write on deals for insert with check (
  (select role from current_profile()) in ('admin','manager','member')
);
create policy deals_update on deals for update using (
  (select role from current_profile()) in ('admin','manager')
  or owner_id = auth.uid()
);

create policy companies_select on companies for select using (
  (select role from current_profile()) in ('admin','manager','member','viewer')
);
create policy contacts_select on contacts for select using (
  (select role from current_profile()) in ('admin','manager','member','viewer')
);
create policy tasks_own on tasks for all using (
  (select role from current_profile()) in ('admin','manager')
  or owner_id = auth.uid()
);
