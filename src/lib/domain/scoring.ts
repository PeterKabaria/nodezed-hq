import type { CandidateAction, Priority } from "./types";
import { needsApproval } from "./policy";

export interface ScoredAction extends CandidateAction {
  score: number;
  autonomous: boolean;
  approval_reason?: string;
}

/**
 * The daily question: "What is the highest-value action we can take today to increase our
 * sustainable net income, and can we execute it without involving the human partner?"
 *
 * score = (expected monthly net gain x probability x priority weight)
 *         / (cash cost + AI cost + Peter's minutes x value of his minute)
 *
 * A small floor on the denominator stops free actions with tiny gains from ranking first.
 */
export function scoreAction(
  action: CandidateAction,
  weights: Record<Priority, number>,
  peterMinuteValueUsd: number,
  costFloorUsd = 1,
): ScoredAction {
  const value =
    Math.max(0, action.expected_monthly_net_gain_usd) *
    clamp(action.probability, 0, 1) *
    weights[action.priority];
  const cost =
    Math.max(0, action.cash_cost_usd) +
    Math.max(0, action.ai_cost_usd) +
    Math.max(0, action.peter_minutes) * peterMinuteValueUsd;
  const approval = needsApproval(action.action_type);
  return {
    ...action,
    score: round(value / Math.max(cost, costFloorUsd), 3),
    autonomous: !approval.required && action.peter_minutes === 0,
    approval_reason: approval.required ? approval.reason : action.peter_minutes > 0 ? "Needs Peter's time" : undefined,
  };
}

export function rankActions(
  actions: CandidateAction[],
  weights: Record<Priority, number>,
  peterMinuteValueUsd: number,
): ScoredAction[] {
  return actions
    .map((a) => scoreAction(a, weights, peterMinuteValueUsd))
    .sort((a, b) => b.score - a.score || Number(b.autonomous) - Number(a.autonomous));
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}
function round(n: number, dp: number) {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}
