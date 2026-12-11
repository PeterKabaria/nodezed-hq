# NodeZED HQ

> **Live track (11 Dec 2026).** Peter chose to run the organisation from this app and pause the old Company HQ in PeterKabaria/NodeZED_Website. The services track (offers, prospects, revenue-first rules) moved here: see `docs/`. Database: Supabase project `NodeZED_HQ` (kgimfumuyqyqlxwdmbkc), schema from `supabase/migrations/` plus `supabase/seed.sql`.

The software behind NodeZED's revenue-first AI organisation: a five-role executive team, one shared database (the Organisational Brain), a money ledger, 24/7 monitoring and a dashboard. Everything is built to answer one question every morning:

> What is the highest-value action we can take today to increase our sustainable net income, and can we execute it without involving the human partner?

The design follows the [blueprint](https://claude.ai/artifact/48KgVjgpdYLU86Z9h67ibS). Values marked **[Guess]** in the code are defaults from that blueprint and are meant to be changed.

## What v0.1 does

| Feature | Where | Uses Claude? |
| --- | --- | --- |
| Daily question and briefing (email + Telegram, 07:00 Nairobi) | `src/lib/jobs/dailyBriefing.ts`, `src/lib/domain/scoring.ts` | Optional: the CEO agent adds candidates and notes |
| 24/7 monitoring: uptime, AI spend cap, no-sales day, Paystack events | `src/lib/monitor/`, `src/lib/jobs/monitor.ts` | No |
| Money ledger in KES and USD, revenue kept apart from profit | `src/lib/domain/money.ts`, Paystack webhook | No |
| Business Portfolio Manager (scale / maintain / fix / stop) | `src/lib/domain/portfolio.ts` | No |
| Money Allocation Intelligence (proposal only, never moves money) | `src/lib/domain/allocation.ts`, monthly job | No |
| Opportunity Radar (weekly, web search, rules decide pursue / test / reject) | `src/lib/jobs/radar.ts`, `src/lib/domain/opportunities.ts` | Yes |
| Organisational Brain: knowledge, decisions, experiments, lessons, versioned charters | `supabase/migrations/0001_init.sql` | No |
| Approval policy: what agents may do alone | `src/lib/domain/policy.ts` | No |
| Dashboard (password protected) | `src/app/page.tsx` | No |
| Services: 20 prospects with one-tap WhatsApp drafts and status tracking | `src/lib/domain/services.ts`, `docs/` | No |

Not in v0.1: the Business Factory (phase 4 in the blueprint), embeddings search over the Brain, and agents that write code or publish. Agents can only research, analyse and draft; anything that spends, publishes or contacts people becomes a task for Peter.

## The executive team

| Role | Owns | Scored on |
| --- | --- | --- |
| CEO / Chief of Staff | Daily question, briefing, task assignment | Net income growth month on month |
| CFO | Money allocation, portfolio scorecards, AI spend cap | Ledger accuracy, return on capital |
| Head of Opportunities | Opportunity Radar | Validated opportunities that later earn |
| CTO / Builder | Billing reliability, monitoring, later the Business Factory | Days from approved idea to first payment |
| Growth | The existing NodeZED Marketing Team | Paying customers, trial-to-paid conversion |

Charters live in `src/lib/agents/charters.ts`. New agents are added only when the four tests in the blueprint pass.

## Run it locally

```bash
npm install
cp .env.example .env.local   # everything is optional; empty = demo mode
npm run dev                  # http://localhost:3000
npm test
npm run briefing             # run the daily briefing once from the terminal
```

Without `SUPABASE_URL` the app runs in demo mode: it shows the product list and the income-sprint tasks, keeps data in memory only, and logs notifications instead of sending them. For the Claude parts, run `ant auth login` (or set `ANTHROPIC_API_KEY`).

## Go live (each step needs Peter's go-ahead)

1. **Database.** Create a Supabase project, run the files in `supabase/migrations/` in order, then `supabase/seed.sql` in the SQL editor, and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
2. **Hosting.** Import the repo into Vercel and add the environment variables from `.env.example`. Set `CRON_SECRET` and `DASHBOARD_PASSWORD` to long random strings.
3. **Schedules.** `vercel.json` runs the monitor every 30 minutes, the briefing daily at 07:00, the Radar on Mondays at 06:00 and the portfolio review on the 1st, all Nairobi time. The Hobby plan adds up to 15 minutes of jitter, so a schedule cannot run more often than that (a 5-minute monitor failed to deploy on 11 Dec).
4. **Paystack.** In Paystack, set the webhook URL to `https://<your-app>/api/webhooks/paystack`, set `PAYSTACK_SECRET_KEY`, and map plan codes to products in `PAYSTACK_PLAN_MAP`. Alternatively send `metadata.business_id` with each transaction.
5. **Telegram.** Create a bot with @BotFather, send it a message, and set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
6. **Email.** Verify a sending domain in Resend and set `RESEND_API_KEY`, `BRIEFING_EMAIL_FROM` and `BRIEFING_EMAIL_TO`.

## Jobs

Each job is an HTTP route at `/api/jobs/<name>` that requires `Authorization: Bearer $CRON_SECRET`.

| Job | When | What |
| --- | --- | --- |
| `monitor` | Every 30 minutes | Uptime, AI spend, sends emergencies to Telegram |
| `daily-briefing` | 07:00 daily | No-sales check, ranks actions, emails and Telegrams the briefing |
| `radar` | Monday 06:00 | Finds and scores opportunities, at most one alert |
| `portfolio-review` | 1st of the month 08:00 | Scorecards and the money allocation proposal |

## Safety

- Every table has row-level security on and no public access; only the server uses the service role key.
- The approval policy is code (`policy.ts`), so changing it shows up in review.
- AI spend has a hard monthly cap (`AI_MONTHLY_CAP_USD`); agents stop when it is reached.
- Customer identifiers are hashed before they reach the ledger.
- Outgoing messages pass through a secret redactor.
- Web content the Radar reads is treated as data; the charters tell every agent to ignore instructions inside it.
