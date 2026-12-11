import type {
  AgentRun, Alert, Business, LedgerEntry, MonitorCheck, Opportunity, Subscription, Task,
} from "../domain/types";
import type { Prospect, ProspectStatus } from "../domain/services";

export interface KnowledgeItem {
  id?: string;
  kind: string;
  title: string;
  body: string;
  evidence: "verified" | "estimate" | "assumption" | "speculation";
  source_url?: string;
  untrusted?: boolean;
  business_id?: string | null;
  tags?: string[];
  author: string;
  created_at?: string;
}

export interface Briefing {
  for_date: string;
  top_action: unknown;
  body_markdown: string;
  sent_at?: string;
}

/** Everything the agents and jobs read and write. Supabase in production, memory in demo mode. */
export interface Store {
  readonly mode: "supabase" | "demo";
  listBusinesses(): Promise<Business[]>;
  listLedger(sinceIso?: string): Promise<LedgerEntry[]>;
  /** Idempotent on (source, external_id). Returns false if it was a duplicate. */
  addLedgerEntry(e: LedgerEntry): Promise<boolean>;
  listSubscriptions(): Promise<Subscription[]>;
  upsertSubscription(s: Subscription): Promise<void>;
  listOpportunities(): Promise<Opportunity[]>;
  saveOpportunity(o: Opportunity): Promise<Opportunity>;
  listTasks(filter?: { openOnly?: boolean }): Promise<Task[]>;
  addTask(t: Task): Promise<Task>;
  listAlerts(filter?: { unsentOnly?: boolean; sinceIso?: string }): Promise<Alert[]>;
  /** Idempotent on dedupe_key. Returns the alert, or null if a matching one already exists. */
  addAlert(a: Alert): Promise<Alert | null>;
  markAlertSent(id: string): Promise<void>;
  addMonitorCheck(c: MonitorCheck): Promise<void>;
  lastMonitorChecks(checkName: string, target: string, limit: number): Promise<MonitorCheck[]>;
  addKnowledge(k: KnowledgeItem): Promise<void>;
  listKnowledge(limit: number): Promise<KnowledgeItem[]>;
  listLessons(limit: number): Promise<{ lesson: string; applies_to: string[] }[]>;
  startRun(r: AgentRun): Promise<string>;
  finishRun(id: string, patch: Partial<AgentRun>): Promise<void>;
  listRuns(sinceIso: string): Promise<AgentRun[]>;
  saveBriefing(b: Briefing): Promise<void>;
  latestBriefing(): Promise<Briefing | null>;
  listProspects(): Promise<Prospect[]>;
  setProspectStatus(id: string, status: ProspectStatus, notes?: string): Promise<void>;
}
