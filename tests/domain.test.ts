import { describe, expect, it } from "vitest";
import { proposeAllocation } from "../src/lib/domain/allocation";
import { cashBalance, pnl, toUsd } from "../src/lib/domain/money";
import { recommend, totalScore } from "../src/lib/domain/opportunities";
import { needsApproval } from "../src/lib/domain/policy";
import { buildScorecard, classify } from "../src/lib/domain/portfolio";
import { priorityWeights } from "../src/lib/domain/priorities";
import { rankActions, scoreAction } from "../src/lib/domain/scoring";
import type { CandidateAction, LedgerEntry, Opportunity } from "../src/lib/domain/types";

const W = { 1: 0.6, 2: 0.3, 3: 0.1 } as const;
const base: CandidateAction = {
  title: "x", owner: "ceo", priority: 1, expected_monthly_net_gain_usd: 100, probability: 0.5,
  cash_cost_usd: 0, ai_cost_usd: 1, peter_minutes: 0, action_type: "analysis",
};

describe("policy", () => {
  it("lets agents research alone but not spend or publish", () => {
    expect(needsApproval("research").required).toBe(false);
    expect(needsApproval("spend")).toEqual({ required: true, reason: "Spends money" });
    expect(needsApproval("publish").required).toBe(true);
    expect(needsApproval("policy_change").required).toBe(true);
  });
});

describe("priority weights", () => {
  it("shift from fast cash to durable income over time", () => {
    expect(priorityWeights("2026-12-01", new Date("2026-12-20"))[1]).toBe(0.6);
    expect(priorityWeights("2026-12-01", new Date("2027-04-02"))[2]).toBe(0.4);
    expect(priorityWeights("2026-12-01", new Date("2027-10-01"))[3]).toBe(0.35);
  });
});

describe("daily question scoring", () => {
  it("applies the blueprint formula", () => {
    // 100 * 0.5 * 0.6 / 1 = 30
    expect(scoreAction(base, W, 0.25).score).toBe(30);
  });
  it("charges for Peter's time and marks the action as not autonomous", () => {
    const s = scoreAction({ ...base, peter_minutes: 20 }, W, 0.25); // cost 1 + 5
    expect(s.score).toBe(5);
    expect(s.autonomous).toBe(false);
  });
  it("marks spending as needing approval", () => {
    const s = scoreAction({ ...base, action_type: "paid_ads" }, W, 0.25);
    expect(s.autonomous).toBe(false);
    expect(s.approval_reason).toBe("Launches paid advertising");
  });
  it("ranks higher value first", () => {
    const r = rankActions([{ ...base, title: "low", expected_monthly_net_gain_usd: 10 }, { ...base, title: "high" }], W, 0.25);
    expect(r.map((a) => a.title)).toEqual(["high", "low"]);
  });
});

describe("money", () => {
  it("converts KES minor units to USD", () => {
    expect(toUsd(129_00, "KES", 129)).toBe(1);
    expect(toUsd(30_00, "USD", 129)).toBe(30);
  });
  const e = (kind: LedgerEntry["kind"], usd: number): LedgerEntry => ({
    occurred_at: "2026-12-05T10:00:00Z", business_id: "b", kind, amount_minor: usd * 100, currency: "USD", amount_usd: usd, source: "t",
  });
  it("never confuses revenue with profit", () => {
    const p = pnl([e("revenue", 100), e("fee", 3), e("refund", 10), e("expense", 20), e("capital_in", 500)]);
    expect(p).toMatchObject({ revenue: 100, net_revenue: 87, net_profit: 67 });
    expect(cashBalance([e("revenue", 100), e("fee", 3), e("capital_in", 500)])).toBe(597);
  });
});

describe("portfolio", () => {
  it("recommends stopping a business with no payers after 90 days", () => {
    expect(classify({ daysLive: 120, payingCustomers90d: 0, lastMonthProfit: 0, monthBeforeProfit: 0, lastMonthRevenue: 0, monthBeforeRevenue: 0, wasInFixLastMonth: false }).verdict).toBe("stop");
  });
  it("scales a profitable, growing business", () => {
    expect(classify({ daysLive: 200, payingCustomers90d: 5, lastMonthProfit: 200, monthBeforeProfit: 150, lastMonthRevenue: 300, monthBeforeRevenue: 250, wasInFixLastMonth: false }).verdict).toBe("scale");
  });
  it("puts a loss-maker into fix, then stop if the fix fails", () => {
    const i = { daysLive: 200, payingCustomers90d: 5, lastMonthProfit: -20, monthBeforeProfit: 10, lastMonthRevenue: 50, monthBeforeRevenue: 60 };
    expect(classify({ ...i, wasInFixLastMonth: false }).verdict).toBe("fix");
    expect(classify({ ...i, wasInFixLastMonth: true }).verdict).toBe("stop");
  });
  it("builds a scorecard from the ledger", () => {
    const now = new Date("2026-12-15T00:00:00Z");
    const ledger: LedgerEntry[] = [
      { occurred_at: "2026-11-10T00:00:00Z", business_id: "a", kind: "revenue", amount_minor: 3000, currency: "USD", amount_usd: 30, source: "p", customer_ref: "c1" },
      { occurred_at: "2026-12-02T00:00:00Z", business_id: "a", kind: "revenue", amount_minor: 3000, currency: "USD", amount_usd: 30, source: "p", customer_ref: "c2" },
    ];
    const sc = buildScorecard({ id: "a", name: "A", state: "live", launched_on: "2026-06-01" }, ledger,
      [{ id: "s1", business_id: "a", customer_ref: "c2", status: "active", plan_amount_usd: 30 }], now);
    expect(sc.last_month.net_profit).toBe(30);
    expect(sc.this_month.revenue).toBe(30);
    expect(sc.mrr_usd).toBe(30);
    expect(sc.paying_customers_90d).toBe(2);
  });
});

describe("allocation", () => {
  it("fills the reserve before anything else", () => {
    const r = proposeAllocation({ cash_usd: 100, monthly_running_cost_usd: 80, reserve_months: 3, scorecards: [] });
    expect(r.lines).toEqual([expect.objectContaining({ bucket: "reserve", amount_usd: 100 })]);
  });
  it("sends what is left to the next test and long-term assets", () => {
    const r = proposeAllocation({ cash_usd: 1000, monthly_running_cost_usd: 100, reserve_months: 3, scorecards: [], validated_opportunity_test_cost_usd: 200 });
    expect(r.lines.map((l) => [l.bucket, l.amount_usd])).toEqual([["reserve", 300], ["new_venture", 200], ["long_term", 500]]);
  });
});

describe("opportunities", () => {
  const strong: Opportunity = {
    title: "t", problem: "p", customer: "c", market: "Kenya", stage: "discovered",
    scores: { demand: 5, purchasing_power: 4, competition: 4, capital_needed: 5, time_to_revenue: 5, margin: 4, recurring: 4, automation: 4, risk: 4, fit: 5 },
    scenarios: { conservative: 100, realistic: 400, optimistic: 1000 },
    evidence: [{ claim: "a", level: "verified" }, { claim: "b", level: "verified" }],
  };
  it("scores on a 0 to 100 scale", () => {
    expect(totalScore(strong.scores)).toBeGreaterThan(80);
    expect(totalScore({})).toBe(0);
  });
  it("pursues only with verified evidence", () => {
    expect(recommend(strong).recommendation).toBe("pursue");
    expect(recommend({ ...strong, evidence: [] }).recommendation).toBe("test");
  });
  it("rejects high-risk ideas regardless of score", () => {
    expect(recommend({ ...strong, scores: { ...strong.scores, risk: 1 } }).recommendation).toBe("reject");
  });
});
