import type { Scorecard } from "./portfolio";
import type { Alert, CandidateAction, Opportunity, Task } from "./types";

/**
 * Rule-based candidate actions for the daily question. These run without any model call.
 * The CEO agent can add more candidates on top; both go through the same scoring.
 * Gains and probabilities here are [Guess] defaults, tuned over time from decision reviews.
 */
export function ruleCandidates(input: {
  scorecards: Scorecard[];
  openAlerts: Alert[];
  openTasks: Task[];
  opportunities: Opportunity[];
}): CandidateAction[] {
  const out: CandidateAction[] = [];

  for (const a of input.openAlerts.filter((x) => x.severity !== "info")) {
    out.push({
      title: `Resolve alert: ${a.title}`,
      owner: "cto",
      priority: 1,
      expected_monthly_net_gain_usd: a.severity === "emergency" ? 300 : 80,
      probability: 0.8,
      cash_cost_usd: 0,
      ai_cost_usd: 0.5,
      peter_minutes: 0,
      action_type: "analysis",
      rationale: "Open problems leak revenue until fixed",
    });
  }

  for (const s of input.scorecards) {
    const name = s.business.name;
    if (s.business.state === "live" && s.paying_customers_90d === 0) {
      out.push({
        title: `Run a real end-to-end Paystack payment, renewal and cancellation on ${name}`,
        owner: "cto",
        business_id: s.business.id,
        priority: 1,
        expected_monthly_net_gain_usd: 150,
        probability: 0.5,
        cash_cost_usd: 1,
        ai_cost_usd: 0.5,
        peter_minutes: 10,
        action_type: "physical_task",
        rationale: "No income work counts until checkout is proven to take money",
      });
    }
    if (s.verdict === "scale") {
      out.push({
        title: `Propose more marketing budget for ${name}`,
        owner: "cfo",
        business_id: s.business.id,
        priority: 2,
        expected_monthly_net_gain_usd: Math.max(50, s.last_month.net_profit * 0.3),
        probability: 0.6,
        cash_cost_usd: 0,
        ai_cost_usd: 0.3,
        peter_minutes: 0,
        action_type: "analysis",
      });
    }
    if (s.verdict === "fix") {
      out.push({
        title: `Design a 30-day fix experiment for ${name} (${s.reason.toLowerCase()})`,
        owner: "ceo",
        business_id: s.business.id,
        priority: 2,
        expected_monthly_net_gain_usd: 60,
        probability: 0.4,
        cash_cost_usd: 0,
        ai_cost_usd: 0.5,
        peter_minutes: 0,
        action_type: "analysis",
      });
    }
    if (s.verdict === "stop") {
      out.push({
        title: `Recommend whether to shut down ${name}`,
        owner: "cfo",
        business_id: s.business.id,
        priority: 3,
        expected_monthly_net_gain_usd: 20,
        probability: 0.9,
        cash_cost_usd: 0,
        ai_cost_usd: 0.2,
        peter_minutes: 5,
        action_type: "internal_report",
      });
    }
    if (s.active_subscribers > 0 && s.churned_last_30d / Math.max(1, s.active_subscribers) > 0.15) {
      out.push({
        title: `Draft a win-back and failed-payment email sequence for ${name}`,
        owner: "growth",
        business_id: s.business.id,
        priority: 2,
        expected_monthly_net_gain_usd: s.mrr_usd * 0.1,
        probability: 0.5,
        cash_cost_usd: 0,
        ai_cost_usd: 0.5,
        peter_minutes: 0,
        action_type: "draft",
      });
    }
  }

  for (const o of input.opportunities.filter((x) => x.stage === "validated")) {
    out.push({
      title: `Ask Peter to approve opportunity: ${o.title}`,
      owner: "opportunities",
      priority: (o.months_to_revenue ?? 6) <= 1 ? 1 : 2,
      expected_monthly_net_gain_usd: o.scenarios?.realistic ?? 0,
      probability: 0.3,
      cash_cost_usd: 0,
      ai_cost_usd: 0.2,
      peter_minutes: 10,
      action_type: "internal_report",
    });
  }

  // Stalled human tasks block revenue; remind once they pass their due date.
  const today = new Date().toISOString().slice(0, 10);
  for (const t of input.openTasks.filter((x) => x.assignee === "peter" && x.due_on && x.due_on < today)) {
    out.push({
      title: `Overdue for Peter: ${t.title}`,
      owner: "ceo",
      business_id: t.business_id,
      priority: t.priority,
      expected_monthly_net_gain_usd: 50,
      probability: 0.5,
      cash_cost_usd: t.cost_usd ?? 0,
      ai_cost_usd: 0,
      peter_minutes: 20,
      action_type: "physical_task",
    });
  }
  return out;
}
