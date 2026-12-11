-- Starting portfolio and the income-sprint tasks. Safe to run once after 0001_init.sql.
insert into businesses (id, name, segment, state, url) values
  ('revit-addin', 'NodeZED Revit Add-in', 'AEC', 'building', null),
  ('load-schedule', 'Load Schedule Calculator', 'AEC', 'live', 'https://nodezed.com'),
  ('web-tools', 'nodezed.com engineering web tools', 'AEC', 'live', 'https://nodezed.com'),
  ('timbrik', 'Timbrik Studio (SketchUp)', 'AEC', 'building', null),
  ('studio', 'NodeZED Studio', 'Builders', 'building', null),
  ('channelpilot', 'ChannelPilot', 'Builders', 'idea', null),
  ('engineering-services', 'Electrical design services', 'Services', 'idea', null)
on conflict (id) do nothing;

insert into tasks (title, assignee, status, priority, business_id, why, where_, materials, cost_usd, expected_outcome, evidence_required, needs_approval, approval_reason, created_by) values
  ('Run one real $1 Paystack payment, renewal and cancellation on the Load Schedule Calculator', 'peter', 'open', 1, 'load-schedule',
   'No income work counts until checkout is proven to take real money', 'nodezed.com, from your phone or laptop', 'A card or M-Pesa with at least $1', 1,
   'Payment shows in Paystack and in the HQ ledger within a minute', 'Paystack reference number', true, 'Spends money', 'ceo'),
  ('Pick the hero product for the first 4 weeks', 'peter', 'open', 1, null,
   'One focused push beats ten small ones on 6 to 8 hours a week', null, null, null,
   'One product named as hero; the Growth team briefs a campaign for it', 'Reply in the project thread', false, null, 'ceo'),
  ('Draft a done-for-you load schedule and cable sizing service offer with prices', 'ceo', 'open', 1, 'engineering-services',
   null, null, null, null, 'One-page offer and price list ready for Peter to review', null, false, null, 'ceo');
