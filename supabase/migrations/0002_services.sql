-- Done-for-you services track (11 Dec 2026): prospects that Peter messages himself.
create table prospects (
  id            text primary key,
  business_name text not null,
  area          text,
  phone         text,
  evidence      text not null,                 -- public evidence they need the offer
  source_url    text not null,                 -- where the evidence came from
  website       text,
  offer         text not null,                 -- launch-site, pay-shop, pay-food, pay-spares, booking
  message_key   text not null check (message_key in ('A', 'B', 'C', 'D')),
  status        text not null default 'new' check (status in ('new', 'checked', 'sent', 'replied', 'call_booked', 'won', 'lost', 'stop')),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table prospects enable row level security;
-- No policies: only the server (service role) reads and writes, like every other table here.
