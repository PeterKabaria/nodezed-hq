import type { Scorecard } from "./portfolio";

export interface AllocationInput {
  cash_usd: number;
  monthly_running_cost_usd: number;
  reserve_months: number; // [Guess] 3 in the blueprint
  scorecards: Scorecard[];
  validated_opportunity_test_cost_usd?: number; // next venture waiting for funds
}

export interface AllocationLine {
  bucket: "reserve" | "reinvest" | "new_venture" | "long_term";
  amount_usd: number;
  target?: string;
  why: string;
}

/**
 * Money Allocation Intelligence: a proposal only. The CFO never moves money.
 * Order: fill the reserve, reinvest in winners, fund the next validated test,
 * then put what is left in long-term assets.
 */
export function proposeAllocation(input: AllocationInput): { lines: AllocationLine[]; unallocated_usd: number } {
  const lines: AllocationLine[] = [];
  let left = Math.max(0, input.cash_usd);

  const reserveTarget = input.monthly_running_cost_usd * input.reserve_months;
  const reserve = Math.min(left, reserveTarget);
  lines.push({
    bucket: "reserve",
    amount_usd: r(reserve),
    why: `Keep ${input.reserve_months} months of running costs ($${r(reserveTarget)}) untouched`,
  });
  left -= reserve;
  if (reserve < reserveTarget) return { lines, unallocated_usd: 0 };

  const winners = input.scorecards
    .filter((s) => s.verdict === "scale")
    .sort((a, b) => b.last_month.net_profit - a.last_month.net_profit);
  if (winners.length && left > 0) {
    const pot = left * 0.5;
    const totalProfit = winners.reduce((t, w) => t + Math.max(1, w.last_month.net_profit), 0);
    for (const w of winners) {
      const share = (pot * Math.max(1, w.last_month.net_profit)) / totalProfit;
      lines.push({
        bucket: "reinvest",
        amount_usd: r(share),
        target: w.business.id,
        why: `${w.business.name} earned $${w.last_month.net_profit} net last month and is growing`,
      });
    }
    left -= pot;
  }

  if (input.validated_opportunity_test_cost_usd && left > 0) {
    const amt = Math.min(left * 0.6, input.validated_opportunity_test_cost_usd);
    lines.push({ bucket: "new_venture", amount_usd: r(amt), why: "Fund the test of the next validated opportunity" });
    left -= amt;
  }

  if (left > 0) {
    lines.push({
      bucket: "long_term",
      amount_usd: r(left),
      why: "Savings or investments outside the businesses; ask a licensed adviser before buying specific products",
    });
    left = 0;
  }
  return { lines, unallocated_usd: r(left) };
}

const r = (n: number) => Math.round(n * 100) / 100;
