import { config } from "../config";
import { buildScorecard, type Scorecard } from "../domain/portfolio";
import { cashBalance, inRange, monthStart, pnl } from "../domain/money";
import type { Store } from "../store";

/** One snapshot of the organisation, shared by the dashboard and the jobs. */
export async function orgSnapshot(store: Store, now = new Date()) {
  const [businesses, ledger, subs, tasks, alerts, opps, runs] = await Promise.all([
    store.listBusinesses(),
    store.listLedger(),
    store.listSubscriptions(),
    store.listTasks({ openOnly: true }),
    store.listAlerts({ sinceIso: new Date(now.getTime() - 7 * 86400_000).toISOString() }),
    store.listOpportunities(),
    store.listRuns(monthStart(now)),
  ]);
  const scorecards: Scorecard[] = businesses
    .filter((b) => b.state !== "closed" && b.state !== "idea")
    .map((b) => buildScorecard(b, ledger, subs, now));
  const thisMonth = pnl(inRange(ledger, monthStart(now), now.toISOString()));
  const aiSpend = runs.reduce((t, r) => t + (r.cost_usd ?? 0), 0);
  return {
    mode: store.mode,
    now: now.toISOString(),
    businesses,
    scorecards,
    thisMonth,
    lastMonth: pnl(inRange(ledger, monthStart(now, 1), monthStart(now))),
    mrr: Math.round(scorecards.reduce((t, s) => t + s.mrr_usd, 0) * 100) / 100,
    cash: cashBalance(ledger),
    tasks,
    alerts,
    opportunities: opps,
    runs,
    aiSpend: Math.round(aiSpend * 100) / 100,
    aiCap: config.aiMonthlyCapUsd,
    recentLedger: [...ledger].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 25),
  };
}

export type OrgSnapshot = Awaited<ReturnType<typeof orgSnapshot>>;
