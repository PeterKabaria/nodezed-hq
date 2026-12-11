export type Currency = "KES" | "USD";
export type Priority = 1 | 2 | 3;
export type EvidenceLevel = "verified" | "estimate" | "assumption" | "speculation";

export type BusinessState =
  | "idea" | "building" | "live" | "scale" | "maintain" | "fix" | "stop" | "closed";

export interface Business {
  id: string;
  name: string;
  segment?: string;
  state: BusinessState;
  launched_on?: string; // ISO date
  url?: string;
}

export type LedgerKind = "revenue" | "refund" | "fee" | "expense" | "capital_in" | "capital_out";

export interface LedgerEntry {
  id?: string;
  occurred_at: string;
  business_id: string | null;
  kind: LedgerKind;
  amount_minor: number;
  currency: Currency;
  amount_usd: number;
  category?: string;
  customer_ref?: string;
  source: string;
  external_id?: string;
  description?: string;
}

export interface Subscription {
  id: string;
  business_id: string | null;
  customer_ref: string;
  status: string;
  plan_amount_usd?: number;
  started_at?: string;
  cancelled_at?: string;
}

export type OpportunityStage =
  | "discovered" | "investigating" | "validated" | "approved" | "building" | "launched" | "rejected";

export interface Opportunity {
  id?: string;
  title: string;
  problem: string;
  customer: string;
  market: "Kenya" | "Africa" | "International";
  stage: OpportunityStage;
  scores: Partial<Record<OpportunityFactor, number>>;
  total_score?: number;
  capital_usd?: number;
  months_to_revenue?: number;
  scenarios?: { conservative: number; realistic: number; optimistic: number };
  evidence: { claim: string; level: EvidenceLevel; source_url?: string }[];
  recommendation?: "pursue" | "test" | "reject";
  reject_reason?: string;
}

export type OpportunityFactor =
  | "demand" | "purchasing_power" | "competition" | "capital_needed" | "time_to_revenue"
  | "margin" | "recurring" | "automation" | "risk" | "fit";

export type TaskStatus = "open" | "in_progress" | "waiting_approval" | "done" | "cancelled";

export interface Task {
  id?: string;
  title: string;
  assignee: string; // agent role or 'peter'
  status: TaskStatus;
  priority: Priority;
  business_id?: string | null;
  why?: string;
  where_?: string;
  materials?: string;
  cost_usd?: number;
  expected_outcome?: string;
  due_on?: string;
  evidence_required?: string;
  needs_approval: boolean;
  approval_reason?: string;
  created_by: string;
  created_at?: string;
}

export interface AgentRun {
  id?: string;
  role: string;
  job: string;
  started_at: string;
  finished_at?: string;
  status: "running" | "ok" | "failed" | "skipped_budget";
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  cost_usd?: number;
  summary?: string;
  error?: string;
}

export interface Alert {
  id?: string;
  severity: "emergency" | "important" | "info";
  title: string;
  body: string;
  dedupe_key?: string;
  sent_at?: string;
  created_at?: string;
}

export interface MonitorCheck {
  check_name: string;
  target: string;
  ok: boolean;
  detail?: string;
  checked_at: string;
}

/** A candidate action for the daily question. */
export interface CandidateAction {
  title: string;
  owner: string;
  priority: Priority;
  business_id?: string | null;
  expected_monthly_net_gain_usd: number;
  probability: number; // 0..1
  cash_cost_usd: number;
  ai_cost_usd: number;
  peter_minutes: number;
  /** An action is autonomous only if it needs no human minutes and no approval. */
  action_type: ActionType;
  rationale?: string;
}

export type ActionType =
  | "research" | "analysis" | "draft" | "code_branch" | "internal_report" | "monitoring"
  | "spend" | "subscription" | "paid_ads" | "contract" | "legal" | "publish" | "customer_email"
  | "outreach" | "production_deploy" | "billing_change" | "policy_change" | "share_personal_data"
  | "physical_task";
