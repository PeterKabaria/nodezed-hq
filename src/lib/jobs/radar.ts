import { z } from "zod";
import { recommend, totalScore } from "../domain/opportunities";
import type { Opportunity } from "../domain/types";
import { sendTelegram } from "../notify";
import type { Store } from "../store";
import { aiConfigured, runAgent } from "../agents/runner";

const Score = z.number().describe("0 to 5, where 5 is always better for us");

const RadarOutput = z.object({
  opportunities: z.array(z.object({
    title: z.string(),
    problem: z.string(),
    customer: z.string(),
    market: z.enum(["Kenya", "Africa", "International"]),
    scores: z.object({
      demand: Score, purchasing_power: Score, competition: Score, capital_needed: Score, time_to_revenue: Score,
      margin: Score, recurring: Score, automation: Score, risk: Score, fit: Score,
    }),
    capital_usd: z.number(),
    months_to_revenue: z.number(),
    scenarios: z.object({ conservative: z.number(), realistic: z.number(), optimistic: z.number() })
      .describe("Monthly net profit in USD after 6 months"),
    evidence: z.array(z.object({
      claim: z.string(),
      level: z.enum(["verified", "estimate", "assumption", "speculation"]),
      source_url: z.string().nullable(),
    })),
  })).describe("3 to 6 candidates, strongest first"),
});

/**
 * Weekly Opportunity Radar. Searches the web, scores candidates, applies the recommendation
 * rules in code (not the model's opinion), saves everything to the Brain and sends Peter at
 * most one alert: the best candidate that earned "pursue" or "test".
 */
export async function runRadar(store: Store, focus?: string) {
  if (!aiConfigured()) return { skipped: "Claude is not configured (set ANTHROPIC_API_KEY)" };

  const existing = await store.listOpportunities();
  const businesses = await store.listBusinesses();
  const out = await runAgent(store, {
    role: "opportunities",
    job: "radar",
    effort: "high",
    webSearch: { maxUses: 12 },
    schema: RadarOutput,
    prompt: [
      "Run this week's Opportunity Radar.",
      focus ? `Focus requested: ${focus}` : "No special focus this week.",
      `NodeZED's existing products: ${businesses.map((b) => `${b.name} (${b.state})`).join("; ")}.`,
      `Already on the radar, do not repeat: ${existing.map((o) => o.title).join("; ") || "none"}.`,
      "Find problems people already pay to solve where NodeZED can reach first revenue within 3 months on under $500.",
      "Use web search for real prices, competitors and demand signals. Cite sources. Mark anything unsourced as an assumption.",
    ].join("\n"),
  });

  const saved: Opportunity[] = [];
  for (const raw of out.opportunities) {
    const base: Opportunity = {
      ...raw,
      stage: "discovered",
      evidence: raw.evidence.map((e) => ({ ...e, source_url: e.source_url ?? undefined })),
    };
    const rec = recommend(base);
    const o: Opportunity = {
      ...base,
      total_score: totalScore(base.scores),
      recommendation: rec.recommendation,
      stage: rec.recommendation === "reject" ? "rejected" : rec.recommendation === "pursue" ? "validated" : "investigating",
      reject_reason: rec.recommendation === "reject" ? rec.reason : undefined,
    };
    saved.push(await store.saveOpportunity(o));
  }

  const best = saved
    .filter((o) => o.recommendation !== "reject")
    .sort((a, b) => (b.total_score ?? 0) - (a.total_score ?? 0))[0];
  if (best) {
    await sendTelegram(
      [
        `Opportunity alert: ${best.title} (score ${best.total_score}, ${best.recommendation})`,
        `Problem: ${best.problem}`,
        `Customer: ${best.customer} (${best.market})`,
        `Capital: $${best.capital_usd}. First revenue in about ${best.months_to_revenue} months.`,
        `Monthly net after 6 months: $${best.scenarios?.conservative} / $${best.scenarios?.realistic} / $${best.scenarios?.optimistic}`,
        "Reply in the project thread to approve a test.",
      ].join("\n"),
    );
  }
  return { saved: saved.length, best: best?.title ?? null };
}
