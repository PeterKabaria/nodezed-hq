import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { config } from "../config";
import { monthStart } from "../domain/money";
import type { Store } from "../store";
import { CHARTERS, type Role } from "./charters";

/** USD per million tokens. Update when prices change. */
const PRICES: Record<string, { in: number; out: number }> = {
  "claude-opus-5-5": { in: 4, out: 20 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
};
/** [Guess] approximate price per web search request; check the current price list. */
const WEB_SEARCH_USD = 0.01;

export function costUsd(model: string, inputTokens: number, outputTokens: number, webSearches = 0): number {
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  return (inputTokens * p.in + outputTokens * p.out) / 1_000_000 + webSearches * WEB_SEARCH_USD;
}

export class BudgetExceededError extends Error {}

export async function monthSpend(store: Store, now = new Date()) {
  const runs = await store.listRuns(monthStart(now));
  return runs.reduce((t, r) => t + (r.cost_usd ?? 0), 0);
}

export interface AgentCall<T extends z.ZodType> {
  role: Role;
  job: string;
  prompt: string;
  schema: T;
  effort?: "low" | "medium" | "high";
  webSearch?: { maxUses: number };
}

/**
 * Runs one agent job: checks the monthly AI budget, calls Claude with the role's charter as the
 * system prompt and a structured-output schema, records tokens and cost in agent_runs.
 */
export async function runAgent<T extends z.ZodType>(store: Store, call: AgentCall<T>): Promise<z.infer<T>> {
  const startedAt = new Date().toISOString();
  const spent = await monthSpend(store);
  if (spent >= config.aiMonthlyCapUsd) {
    await store.startRun({ role: call.role, job: call.job, started_at: startedAt, status: "skipped_budget", finished_at: startedAt });
    throw new BudgetExceededError(`AI spend $${spent.toFixed(2)} has reached the $${config.aiMonthlyCapUsd} monthly cap`);
  }

  const runId = await store.startRun({ role: call.role, job: call.job, started_at: startedAt, status: "running", model: config.claudeModel });
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: call.prompt }];
  const tools: Anthropic.Beta.BetaToolUnion[] = call.webSearch
    ? [{ type: "web_search_20260318", name: "web_search", max_uses: call.webSearch.maxUses }]
    : [];

  let inputTokens = 0;
  let outputTokens = 0;
  let searches = 0;
  try {
    // A web search can pause a long turn; continue it a few times before giving up.
    for (let turn = 0; turn < 4; turn++) {
      const res = await client.beta.messages.parse({
        model: config.claudeModel,
        max_tokens: 16000,
        system: CHARTERS[call.role].charter,
        messages,
        tools,
        output_config: { effort: call.effort ?? "medium", format: betaZodOutputFormat(call.schema) },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      inputTokens += res.usage.input_tokens + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
      outputTokens += res.usage.output_tokens;
      searches += res.usage.server_tool_use?.web_search_requests ?? 0;

      if (res.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: res.content });
        continue;
      }
      if (res.stop_reason === "refusal") throw new Error(`Model declined: ${res.stop_details?.category ?? "unknown"}`);
      if (res.stop_reason === "max_tokens") throw new Error("Output hit max_tokens before finishing");
      if (res.parsed_output == null) throw new Error("No structured output returned");

      await store.finishRun(runId, {
        status: "ok", finished_at: new Date().toISOString(), input_tokens: inputTokens, output_tokens: outputTokens,
        cost_usd: round4(costUsd(config.claudeModel, inputTokens, outputTokens, searches)),
      });
      return res.parsed_output as z.infer<T>;
    }
    throw new Error("Turn kept pausing; gave up after 4 continuations");
  } catch (err) {
    let message = err instanceof Error ? err.message : String(err);
    if (err instanceof Anthropic.AuthenticationError) message = "Anthropic credentials missing or invalid";
    else if (err instanceof Anthropic.RateLimitError) message = "Rate limited by the Anthropic API";
    else if (err instanceof Anthropic.APIError) message = `Anthropic API error ${err.status}: ${err.message}`;
    await store.finishRun(runId, {
      status: "failed", finished_at: new Date().toISOString(), error: message, input_tokens: inputTokens,
      output_tokens: outputTokens, cost_usd: round4(costUsd(config.claudeModel, inputTokens, outputTokens, searches)),
    });
    throw new Error(message);
  }
}

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;
