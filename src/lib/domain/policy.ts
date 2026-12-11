import type { ActionType } from "./types";

/**
 * Approval policy from the blueprint's guardrails table and section 4 of the brief.
 * Agents may run anything in AUTONOMOUS on their own. Everything else waits for Peter.
 * Changing this file is a "policy_change" and itself needs Peter's approval.
 */
export const AUTONOMOUS: ReadonlySet<ActionType> = new Set<ActionType>([
  "research", "analysis", "draft", "code_branch", "internal_report", "monitoring",
]);

const REASONS: Record<Exclude<ActionType, "research" | "analysis" | "draft" | "code_branch" | "internal_report" | "monitoring">, string> = {
  spend: "Spends money",
  subscription: "Starts a paid subscription",
  paid_ads: "Launches paid advertising",
  contract: "Signs or agrees to a contract",
  legal: "Makes a legal or tax commitment",
  publish: "Publishes something public",
  customer_email: "Sends a message to customers",
  outreach: "Contacts people outside the organisation",
  production_deploy: "Changes a live production system",
  billing_change: "Changes billing or checkout",
  policy_change: "Changes money, security or permission rules",
  share_personal_data: "Shares customer or personal data",
  physical_task: "Needs Peter in person",
};

export function needsApproval(type: ActionType): { required: boolean; reason?: string } {
  if (AUTONOMOUS.has(type)) return { required: false };
  return { required: true, reason: REASONS[type as keyof typeof REASONS] };
}
