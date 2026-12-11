import { config } from "../config";
import { proposeAllocation } from "../domain/allocation";
import { sendEmail } from "../notify";
import type { Store } from "../store";
import { orgSnapshot } from "./state";

/**
 * Monthly portfolio review and money allocation proposal (Business Portfolio Manager and
 * Money Allocation Intelligence). Deterministic: the numbers come from the ledger, not a model.
 * It proposes only; Peter approves and moves the money.
 */
export async function runPortfolioReview(store: Store, now = new Date()) {
  const snap = await orgSnapshot(store, now);
  const best = snap.opportunities
    .filter((o) => o.stage === "validated" || o.stage === "approved")
    .sort((a, b) => (b.total_score ?? 0) - (a.total_score ?? 0))[0];
  const allocation = proposeAllocation({
    cash_usd: snap.cash,
    monthly_running_cost_usd: config.monthlyRunningCostUsd,
    reserve_months: config.reserveMonths,
    scorecards: snap.scorecards,
    validated_opportunity_test_cost_usd: best?.capital_usd,
  });

  const lines = [
    `NodeZED HQ monthly portfolio review, ${now.toISOString().slice(0, 7)}`,
    "",
    "SCORECARDS (last full month, USD)",
    ...snap.scorecards.map(
      (s) => `- ${s.business.name}: ${s.verdict.toUpperCase()}. Net profit ${s.last_month.net_profit}, MRR ${s.mrr_usd}, ${s.active_subscribers} subscribers, ${s.churned_last_30d} churned. ${s.reason}.`,
    ),
    "",
    `MONEY ALLOCATION PROPOSAL (cash on hand $${snap.cash})`,
    ...allocation.lines.map((l) => `- ${l.bucket}${l.target ? ` (${l.target})` : ""}: $${l.amount_usd}. ${l.why}`),
    "",
    "This is a proposal. Nothing moves until you approve it.",
  ];
  const body = lines.join("\n");
  await sendEmail(`NodeZED HQ portfolio review, ${now.toISOString().slice(0, 7)}`, body);
  return { scorecards: snap.scorecards.map((s) => ({ id: s.business.id, verdict: s.verdict })), allocation, body };
}
