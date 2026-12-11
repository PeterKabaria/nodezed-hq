import type { Opportunity, OpportunityFactor } from "./types";

/**
 * Opportunity scoring for the Radar. Each factor is rated 0..5 where 5 is always "better
 * for us" (so low competition, low capital and fast revenue score high).
 * Weights follow section 12 of the brief, tilted toward time to revenue for priority 1.
 */
export const FACTOR_WEIGHTS: Record<OpportunityFactor, number> = {
  demand: 0.16,
  purchasing_power: 0.1,
  competition: 0.08,
  capital_needed: 0.1,
  time_to_revenue: 0.14,
  margin: 0.1,
  recurring: 0.1,
  automation: 0.08,
  risk: 0.06,
  fit: 0.08,
};

export function totalScore(scores: Opportunity["scores"]): number {
  let sum = 0;
  for (const [f, w] of Object.entries(FACTOR_WEIGHTS) as [OpportunityFactor, number][]) {
    const s = scores[f];
    sum += w * (typeof s === "number" ? Math.min(5, Math.max(0, s)) : 0);
  }
  return Math.round((sum / 5) * 1000) / 10; // 0..100
}

/** Recommendation rules: evidence first, excitement never. */
export function recommend(o: Opportunity): { recommendation: "pursue" | "test" | "reject"; reason: string } {
  const score = totalScore(o.scores);
  const verified = o.evidence.filter((e) => e.level === "verified").length;
  if ((o.scores.risk ?? 0) <= 1) return { recommendation: "reject", reason: "Risk too high (legal, financial or platform)" };
  if (score < 50) return { recommendation: "reject", reason: `Score ${score} is under 50` };
  if (verified < 2) return { recommendation: "test", reason: `Score ${score}, but only ${verified} verified evidence item(s); run a cheap test first` };
  if (score >= 70 && (o.scenarios?.conservative ?? 0) > 0) {
    return { recommendation: "pursue", reason: `Score ${score}, ${verified} verified facts, profitable even in the conservative case` };
  }
  return { recommendation: "test", reason: `Score ${score}; validate willingness to pay before building` };
}
