-- NodeZED HQ: the Organisational Brain, the ledger and the work queue.
-- One schema shared by every agent and job. Run with `supabase db push`
-- or paste into the Supabase SQL editor.

create extension if not exists vector;

-- How sure we are about a piece of information (the brief requires this on every record).
create type evidence_level as enum ('verified', 'estimate', 'assumption', 'speculation');

-- ---------------------------------------------------------------------------
-- Businesses (the portfolio) and the ledger
-- ---------------------------------------------------------------------------
create type business_state as enum ('idea', 'building', 'live', 'scale', 'maintain', 'fix', 'stop', 'closed');

create table businesses (
  id            text primary key,              -- short slug, e.g. 'load-schedule'
  name          text not null,
  segment       text,                          -- AEC, Builders, Trading, Services...
  state         business_state not null default 'live',
  launched_on   date,
  url           text,
  notes         text,
  created_at    timestamptz not null default now()
);

create type ledger_kind as enum ('revenue', 'refund', 'fee', 'expense', 'capital_in', 'capital_out');

create table ledger_entries (
  id            uuid primary key default gen_random_uuid(),
  occurred_at   timestamptz not null,
  business_id   text references businesses(id),  -- null = organisation-wide cost
  kind          ledger_kind not null,
  amount_minor  bigint not null,                 -- always positive, in minor units of currency
  currency      text not null check (currency in ('KES', 'USD')),
  amount_usd    numeric(14, 2) not null,         -- converted at the rate on the day
  category      text,                            -- e.g. 'ai', 'hosting', 'paystack_fee', 'ads'
  customer_ref  text,                            -- hashed customer id, never raw personal data
  source        text not null,                   -- 'paystack', 'manual', 'anthropic', ...
  external_id   text,                            -- idempotency key from the source
  description   text,
  created_at    timestamptz not null default now(),
  unique (source, external_id)
);
create index ledger_by_business_time on ledger_entries (business_id, occurred_at);

create table subscriptions (
  id            text primary key,              -- Paystack subscription code
  business_id   text references businesses(id),
  customer_ref  text not null,
  status        text not null,                 -- active, non-renewing, cancelled, attention
  plan_amount_usd numeric(10, 2),
  started_at    timestamptz,
  cancelled_at  timestamptz,
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Brain: knowledge, decisions, experiments, lessons
-- ---------------------------------------------------------------------------
create table knowledge (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null,                 -- research, customer_feedback, market, competitor, business
  title         text not null,
  body          text not null,
  evidence      evidence_level not null,
  source_url    text,
  untrusted     boolean not null default false,-- true for anything scraped from outside
  business_id   text references businesses(id),
  tags          text[] not null default '{}',
  embedding     vector(1024),
  author        text not null,                 -- agent role or 'peter'
  created_at    timestamptz not null default now()
);

create table decisions (
  id            uuid primary key default gen_random_uuid(),
  decided_at    timestamptz not null default now(),
  title         text not null,
  reasoning     text not null,
  expected      text not null,                 -- what we expect to happen, measurable
  review_on     date,
  actual        text,                          -- filled at review
  outcome       text check (outcome in ('better', 'as_expected', 'worse')),
  business_id   text references businesses(id),
  author        text not null
);

create table experiments (
  id            uuid primary key default gen_random_uuid(),
  business_id   text references businesses(id),
  hypothesis    text not null,
  metric        text not null,
  baseline      numeric,
  target        numeric,
  result        numeric,
  status        text not null default 'running' check (status in ('planned', 'running', 'won', 'lost', 'inconclusive')),
  started_on    date,
  ends_on       date,
  created_at    timestamptz not null default now()
);

create table lessons (
  id            uuid primary key default gen_random_uuid(),
  lesson        text not null,
  from_kind     text not null,                 -- decision, experiment, incident
  from_id       uuid,
  applies_to    text[] not null default '{}',  -- agent roles or topics
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Opportunity Radar
-- ---------------------------------------------------------------------------
create type opportunity_stage as enum ('discovered', 'investigating', 'validated', 'approved', 'building', 'launched', 'rejected');

create table opportunities (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  problem       text not null,
  customer      text not null,
  market        text not null,                 -- Kenya, Africa, International
  stage         opportunity_stage not null default 'discovered',
  scores        jsonb not null default '{}',   -- factor -> 0..5, see src/lib/domain/opportunities.ts
  total_score   numeric,
  capital_usd   numeric,
  months_to_revenue numeric,
  scenarios     jsonb,                         -- conservative / realistic / optimistic monthly net USD
  evidence      jsonb not null default '[]',   -- [{claim, level, source_url}]
  recommendation text check (recommendation in ('pursue', 'test', 'reject')),
  reject_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Work queue: tasks for agents and for Peter
-- ---------------------------------------------------------------------------
create table tasks (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  assignee      text not null,                 -- agent role or 'peter'
  status        text not null default 'open' check (status in ('open', 'in_progress', 'waiting_approval', 'done', 'cancelled')),
  priority      int not null default 2,        -- the financial priority it serves: 1, 2 or 3
  business_id   text references businesses(id),
  -- Human task card fields from the brief (section 5)
  why           text,
  where_        text,
  materials     text,
  cost_usd      numeric,
  expected_outcome text,
  due_on        date,
  evidence_required text,
  needs_approval boolean not null default false,
  approval_reason text,
  created_by    text not null,
  created_at    timestamptz not null default now(),
  done_at       timestamptz
);

-- ---------------------------------------------------------------------------
-- Agents, their versioned charters, runs and spend
-- ---------------------------------------------------------------------------
create table agent_charters (
  role          text not null,
  version       int not null,
  charter       text not null,
  change_reason text not null,
  approved_by   text,                          -- 'peter' for changes to money, security or permission rules
  active        boolean not null default false,
  created_at    timestamptz not null default now(),
  primary key (role, version)
);

create table agent_runs (
  id            uuid primary key default gen_random_uuid(),
  role          text not null,
  job           text not null,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  status        text not null default 'running' check (status in ('running', 'ok', 'failed', 'skipped_budget')),
  model         text,
  input_tokens  int,
  output_tokens int,
  cost_usd      numeric(10, 4),
  summary       text,
  error         text
);

-- ---------------------------------------------------------------------------
-- Monitoring and alerts
-- ---------------------------------------------------------------------------
create table monitor_checks (
  id            uuid primary key default gen_random_uuid(),
  check_name    text not null,
  target        text not null,
  ok            boolean not null,
  detail        text,
  checked_at    timestamptz not null default now()
);
create index monitor_checks_recent on monitor_checks (check_name, target, checked_at desc);

create table alerts (
  id            uuid primary key default gen_random_uuid(),
  severity      text not null check (severity in ('emergency', 'important', 'info')),
  title         text not null,
  body          text not null,
  dedupe_key    text,
  sent_at       timestamptz,
  created_at    timestamptz not null default now()
);
create unique index alerts_dedupe on alerts (dedupe_key) where dedupe_key is not null;

create table briefings (
  id            uuid primary key default gen_random_uuid(),
  for_date      date not null unique,
  top_action    jsonb not null,
  body_markdown text not null,
  sent_at       timestamptz,
  created_at    timestamptz not null default now()
);

-- Every table is server-only: the app uses the service role key on the server
-- and no anon access is granted.
alter table businesses enable row level security;
alter table ledger_entries enable row level security;
alter table subscriptions enable row level security;
alter table knowledge enable row level security;
alter table decisions enable row level security;
alter table experiments enable row level security;
alter table lessons enable row level security;
alter table opportunities enable row level security;
alter table tasks enable row level security;
alter table agent_charters enable row level security;
alter table agent_runs enable row level security;
alter table monitor_checks enable row level security;
alter table alerts enable row level security;
alter table briefings enable row level security;
