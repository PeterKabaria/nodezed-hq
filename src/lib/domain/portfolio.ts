import type { Business, LedgerEntry, Subscription } from "./types";
import { inRange, monthStart, pnl, type PnL } from "./money";

export type PortfolioVerdict = "scale" | "maintain" | "fix" | "stop" | "too_early";

export interface Scorecard {
  business: Business;
  this_month: PnL;
  last_month: PnL;
  month_before: PnL;
  mrr_usd: number;
  active_subscribers: number;
  churned_last_30d: number;
  paying_customers_90d: number;
  verdict: PortfolioVerdict;
  reason: string;
}

/**
 * Portfolio rules from the blueprint ([Guess] thresholds, adjustable):
 * - Scale:    profitable and growing for 2 completed months
 * - Maintain: profitable, flat or slightly down
 * - Fix:      losing money or shrinking
 * - Stop:     no paying customers after 90 days live, or still losing money
 *             after a Fix round (Peter decides; the system only recommends)
 */
export function buildScorecard(
  business: Business,
  ledger: LedgerEntry[],
  subs: Subscription[],
  now: Date,
  opts: { wasInFixLastMonth?: boolean } = {},
): Scorecard {
  const mine = ledger.filter((e) => e.business_id === business.id);
  const thisMonth = pnl(inRange(mine, monthStart(now), now.toISOString()));
  const lastMonth = pnl(inRange(mine, monthStart(now, 1), monthStart(now)));
  const monthBefore = pnl(inRange(mine, monthStart(now, 2), monthStart(now, 1)));

  const mySubs = subs.filter((s) => s.business_id === business.id);
  const active = mySubs.filter((s) => s.status === "active");
  const mrr = active.reduce((sum, s) => sum + (s.plan_amount_usd ?? 0), 0);
  const thirtyDaysAgo = now.getTime() - 30 * 86400_000;
  const churned = mySubs.filter((s) => s.cancelled_at && Date.parse(s.cancelled_at) >= thirtyDaysAgo).length;

  const ninetyDaysAgo = new Date(now.getTime() - 90 * 86400_000).toISOString();
  const payers = new Set(
    inRange(mine, ninetyDaysAgo, now.toISOString())
      .filter((e) => e.kind === "revenue" && e.customer_ref)
      .map((e) => e.customer_ref),
  );

  const daysLive = business.launched_on ? (now.getTime() - Date.parse(business.launched_on)) / 86400_000 : 0;
  const { verdict, reason } = classify({
    daysLive,
    payingCustomers90d: payers.size,
    lastMonthProfit: lastMonth.net_profit,
    monthBeforeProfit: monthBefore.net_profit,
    lastMonthRevenue: lastMonth.net_revenue,
    monthBeforeRevenue: monthBefore.net_revenue,
    wasInFixLastMonth: opts.wasInFixLastMonth ?? business.state === "fix",
  });

  return {
    business,
    this_month: thisMonth,
    last_month: lastMonth,
    month_before: monthBefore,
    mrr_usd: Math.round(mrr * 100) / 100,
    active_subscribers: active.length,
    churned_last_30d: churned,
    paying_customers_90d: payers.size,
    verdict,
    reason,
  };
}

export function classify(i: {
  daysLive: number;
  payingCustomers90d: number;
  lastMonthProfit: number;
  monthBeforeProfit: number;
  lastMonthRevenue: number;
  monthBeforeRevenue: number;
  wasInFixLastMonth: boolean;
}): { verdict: PortfolioVerdict; reason: string } {
  if (i.daysLive >= 90 && i.payingCustomers90d === 0) {
    return { verdict: "stop", reason: "Live for 90+ days with no paying customers" };
  }
  if (i.daysLive < 60 && i.lastMonthProfit <= 0) {
    return { verdict: "too_early", reason: "Under 60 days live; judge after two full months" };
  }
  if (i.lastMonthProfit < 0) {
    if (i.wasInFixLastMonth) return { verdict: "stop", reason: "Still losing money after a Fix round" };
    return { verdict: "fix", reason: "Lost money last month" };
  }
  const growing = i.lastMonthRevenue > i.monthBeforeRevenue * 1.05;
  if (i.lastMonthProfit > 0 && i.monthBeforeProfit > 0 && growing) {
    return { verdict: "scale", reason: "Profitable two months running and revenue up over 5%" };
  }
  if (i.monthBeforeRevenue > 0 && i.lastMonthRevenue < i.monthBeforeRevenue * 0.8) {
    return { verdict: "fix", reason: "Revenue fell more than 20% month on month" };
  }
  if (i.lastMonthProfit > 0) return { verdict: "maintain", reason: "Profitable but not growing" };
  return { verdict: "fix", reason: "Break-even; needs a clear growth experiment" };
}
