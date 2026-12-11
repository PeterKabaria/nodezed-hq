import { z } from "zod";
import { config } from "../config";
import { ruleCandidates } from "../domain/candidates";
import { priorityWeights } from "../domain/priorities";
import { rankActions, type ScoredAction } from "../domain/scoring";
import type { CandidateAction } from "../domain/types";
import { checkRevenueDrop } from "../monitor/checks";
import { sendEmail, sendTelegram } from "../notify";
import type { Store } from "../store";
import { aiConfigured, runAgent } from "../agents/runner";
import { orgSnapshot, type OrgSnapshot } from "./state";

const ACTION_TYPES = [
  "research", "analysis", "draft", "code_branch", "internal_report", "monitoring", "spend", "subscription",
  "paid_ads", "contract", "legal", "publish", "customer_email", "outreach", "production_deploy",
  "billing_change", "policy_change", "share_personal_data", "physical_task",
] as const;

const CeoOutput = z.object({
  extra_candidates: z.array(z.object({
    title: z.string(),
    owner: z.enum(["ceo", "cfo", "opportunities", "cto", "growth", "peter"]),
    priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    business_id: z.string().nullable(),
    expected_monthly_net_gain_usd: z.number(),
    probability: z.number(),
    cash_cost_usd: z.number(),
    ai_cost_usd: z.number(),
    peter_minutes: z.number(),
    action_type: z.enum(ACTION_TYPES),
    rationale: z.string(),
  })).describe("Up to 5 actions the rule-based list missed. Estimates must be conservative."),
  briefing_notes: z.string().describe("2 to 5 short sentences on what matters today, plain English, no hype."),
});

/**
 * The daily question. Rules generate candidates; the CEO agent (when Claude is configured)
 * adds candidates and notes; every candidate is scored the same way; the winner and the
 * human task cards go to Peter by email and Telegram.
 */
export async function runDailyBriefing(store: Store, now = new Date()) {
  await checkRevenueDrop(store, now);
  const snap = await orgSnapshot(store, now);
  const candidates: CandidateAction[] = ruleCandidates({
    scorecards: snap.scorecards,
    openAlerts: snap.alerts.filter((a) => !a.sent_at),
    openTasks: snap.tasks,
    opportunities: snap.opportunities,
  });

  // Open tasks in the queue are candidates too, so the sprint keeps moving.
  for (const t of snap.tasks.filter((x) => x.status === "open")) {
    const forPeter = t.assignee === "peter";
    candidates.push({
      title: t.title,
      owner: t.assignee,
      priority: t.priority,
      business_id: t.business_id,
      expected_monthly_net_gain_usd: t.priority === 1 ? 150 : 60,
      probability: 0.5,
      cash_cost_usd: t.cost_usd ?? 0,
      ai_cost_usd: forPeter ? 0 : 0.5,
      peter_minutes: forPeter ? 30 : 0,
      action_type: t.needs_approval ? "spend" : forPeter ? "physical_task" : "analysis",
      rationale: t.why,
    });
  }

  let notes = "";
  if (aiConfigured()) {
    try {
      const lessons = await store.listLessons(10);
      const out = await runAgent(store, {
        role: "ceo",
        job: "daily-briefing",
        effort: "medium",
        schema: CeoOutput,
        prompt: [
          `Today is ${now.toISOString().slice(0, 10)}. Here is the organisation's state as JSON.`,
          "<state>",
          JSON.stringify({
            this_month: snap.thisMonth,
            last_month: snap.lastMonth,
            mrr: snap.mrr,
            cash: snap.cash,
            scorecards: snap.scorecards.map((s) => ({
              id: s.business.id, name: s.business.name, state: s.business.state,
              verdict: s.verdict, reason: s.reason, last_month: s.last_month, mrr: s.mrr_usd,
            })),
            alerts: snap.alerts.map((a) => ({ severity: a.severity, title: a.title })),
            open_tasks: snap.tasks.map((t) => ({ title: t.title, assignee: t.assignee, status: t.status })),
            opportunities: snap.opportunities.map((o) => ({ title: o.title, stage: o.stage, score: o.total_score })),
            candidates_so_far: candidates.map((c) => c.title),
            lessons,
          }),
          "</state>",
          "Add up to 5 candidate actions the list missed that could raise sustainable net income, and write the briefing notes.",
        ].join("\n"),
      });
      candidates.push(...out.extra_candidates);
      notes = out.briefing_notes;
    } catch (e) {
      notes = `The CEO agent did not run today (${e instanceof Error ? e.message : e}). Rule-based ranking only.`;
    }
  }

  const ranked = rankActions(candidates, priorityWeights(config.orgStartDate, now), config.peterMinuteValueUsd);
  const top = ranked[0] ?? null;
  const body = renderBriefing(now, snap, ranked, notes);
  const date = now.toISOString().slice(0, 10);

  await store.saveBriefing({ for_date: date, top_action: top, body_markdown: body });
  const emailed = await sendEmail(`NodeZED HQ briefing, ${date}`, body);
  const short = top
    ? `Today's top action: ${top.title}\nCan run without you: ${top.autonomous ? "yes" : `no (${top.approval_reason})`}\nNet profit this month: $${snap.thisMonth.net_profit}`
    : "No candidate actions today.";
  const telegrammed = await sendTelegram(short);
  if (emailed) {
    for (const a of snap.alerts.filter((x) => !x.sent_at && x.id)) await store.markAlertSent(a.id!);
  }

  return { top, ranked: ranked.slice(0, 10), emailed, telegrammed, body };
}

export function renderBriefing(now: Date, snap: OrgSnapshot, ranked: ScoredAction[], notes: string) {
  const top = ranked[0];
  const lines: string[] = [];
  lines.push(`NodeZED HQ daily briefing, ${now.toISOString().slice(0, 10)}`);
  lines.push("");
  lines.push("THE DAILY QUESTION");
  if (top) {
    lines.push(`Highest-value action today: ${top.title}`);
    lines.push(`Owner: ${top.owner}. Serves priority ${top.priority}. Score ${top.score}.`);
    lines.push(`Can we do it without you? ${top.autonomous ? "Yes, the team starts it today." : `No: ${top.approval_reason}.`}`);
  } else {
    lines.push("No candidate actions today.");
  }
  if (notes) {
    lines.push("");
    lines.push(notes);
  }
  lines.push("");
  lines.push("MONEY (USD)");
  lines.push(`This month: revenue ${snap.thisMonth.revenue}, fees ${snap.thisMonth.fees}, expenses ${snap.thisMonth.expenses}, net profit ${snap.thisMonth.net_profit}`);
  lines.push(`Last month net profit: ${snap.lastMonth.net_profit}. MRR: ${snap.mrr}. AI spend: ${snap.aiSpend} of ${snap.aiCap} cap.`);
  const important = snap.alerts.filter((a) => a.severity !== "info");
  if (important.length) {
    lines.push("");
    lines.push("ALERTS (last 7 days)");
    for (const a of important.slice(0, 8)) lines.push(`- [${a.severity}] ${a.title}`);
  }
  const mine = snap.tasks.filter((t) => t.assignee === "peter" && t.status !== "done");
  if (mine.length) {
    lines.push("");
    lines.push("NEEDS YOU");
    for (const t of mine) {
      lines.push(`- ${t.title}`);
      if (t.why) lines.push(`  Why: ${t.why}`);
      if (t.where_) lines.push(`  Where: ${t.where_}`);
      if (t.materials) lines.push(`  Materials: ${t.materials}`);
      if (t.cost_usd != null) lines.push(`  Cost: $${t.cost_usd}`);
      if (t.expected_outcome) lines.push(`  Expected outcome: ${t.expected_outcome}`);
      if (t.due_on) lines.push(`  Deadline: ${t.due_on}`);
      if (t.evidence_required) lines.push(`  Evidence: ${t.evidence_required}`);
    }
  }
  lines.push("");
  lines.push("NEXT BEST ACTIONS");
  for (const a of ranked.slice(1, 6)) lines.push(`- ${a.title} (score ${a.score}${a.autonomous ? ", autonomous" : ""})`);
  return lines.join("\n");
}
