import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AgentRun, Alert, Business, LedgerEntry, MonitorCheck, Opportunity, Subscription, Task,
} from "../domain/types";
import type { Prospect, ProspectStatus } from "../domain/services";
import type { Briefing, KnowledgeItem, Store } from "./store";

/** Server-only. Uses the service role key, which must never reach the browser. */
export class SupabaseStore implements Store {
  readonly mode = "supabase" as const;
  private db: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
  }

  private async rows<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
    const { data, error } = await q;
    if (error) throw new Error(`Supabase: ${error.message}`);
    return data as T;
  }

  listBusinesses() { return this.rows<Business[]>(this.db.from("businesses").select("*").order("name")); }

  listLedger(sinceIso?: string) {
    let q = this.db.from("ledger_entries").select("*").order("occurred_at");
    if (sinceIso) q = q.gte("occurred_at", sinceIso);
    return this.rows<LedgerEntry[]>(q);
  }

  async addLedgerEntry(e: LedgerEntry) {
    const { error } = await this.db.from("ledger_entries").insert(e);
    if (!error) return true;
    if (error.code === "23505") return false; // unique (source, external_id): already recorded
    throw new Error(`Supabase: ${error.message}`);
  }

  listSubscriptions() { return this.rows<Subscription[]>(this.db.from("subscriptions").select("*")); }
  async upsertSubscription(s: Subscription) {
    await this.rows(this.db.from("subscriptions").upsert({ ...s, updated_at: new Date().toISOString() }));
  }

  listOpportunities() {
    return this.rows<Opportunity[]>(this.db.from("opportunities").select("*").order("total_score", { ascending: false }));
  }
  async saveOpportunity(o: Opportunity) {
    const rows = await this.rows<Opportunity[]>(
      this.db.from("opportunities").upsert({ ...o, updated_at: new Date().toISOString() }).select(),
    );
    return rows[0];
  }

  listTasks(filter?: { openOnly?: boolean }) {
    let q = this.db.from("tasks").select("*").order("priority").order("created_at");
    if (filter?.openOnly) q = q.not("status", "in", "(done,cancelled)");
    return this.rows<Task[]>(q);
  }
  async addTask(t: Task) {
    const rows = await this.rows<Task[]>(this.db.from("tasks").insert(t).select());
    return rows[0];
  }

  listAlerts(filter?: { unsentOnly?: boolean; sinceIso?: string }) {
    let q = this.db.from("alerts").select("*").order("created_at", { ascending: false });
    if (filter?.unsentOnly) q = q.is("sent_at", null);
    if (filter?.sinceIso) q = q.gte("created_at", filter.sinceIso);
    return this.rows<Alert[]>(q);
  }
  async addAlert(a: Alert) {
    const { data, error } = await this.db.from("alerts").insert(a).select();
    if (error?.code === "23505") return null;
    if (error) throw new Error(`Supabase: ${error.message}`);
    return (data as Alert[])[0];
  }
  async markAlertSent(id: string) {
    await this.rows(this.db.from("alerts").update({ sent_at: new Date().toISOString() }).eq("id", id));
  }

  async addMonitorCheck(c: MonitorCheck) { await this.rows(this.db.from("monitor_checks").insert(c)); }
  lastMonitorChecks(checkName: string, target: string, limit: number) {
    return this.rows<MonitorCheck[]>(
      this.db.from("monitor_checks").select("*").eq("check_name", checkName).eq("target", target)
        .order("checked_at", { ascending: false }).limit(limit),
    );
  }

  async addKnowledge(k: KnowledgeItem) { await this.rows(this.db.from("knowledge").insert(k)); }
  listKnowledge(limit: number) {
    return this.rows<KnowledgeItem[]>(this.db.from("knowledge").select("*").order("created_at", { ascending: false }).limit(limit));
  }
  listLessons(limit: number) {
    return this.rows<{ lesson: string; applies_to: string[] }[]>(
      this.db.from("lessons").select("lesson, applies_to").order("created_at", { ascending: false }).limit(limit),
    );
  }

  async startRun(r: AgentRun) {
    const rows = await this.rows<{ id: string }[]>(this.db.from("agent_runs").insert(r).select("id"));
    return rows[0].id;
  }
  async finishRun(id: string, patch: Partial<AgentRun>) {
    await this.rows(this.db.from("agent_runs").update(patch).eq("id", id));
  }
  listRuns(sinceIso: string) {
    return this.rows<AgentRun[]>(this.db.from("agent_runs").select("*").gte("started_at", sinceIso).order("started_at", { ascending: false }));
  }

  async saveBriefing(b: Briefing) { await this.rows(this.db.from("briefings").upsert(b, { onConflict: "for_date" })); }
  async latestBriefing() {
    const rows = await this.rows<Briefing[]>(this.db.from("briefings").select("*").order("for_date", { ascending: false }).limit(1));
    return rows[0] ?? null;
  }

  listProspects() { return this.rows<Prospect[]>(this.db.from("prospects").select("*").order("id")); }
  async setProspectStatus(id: string, status: ProspectStatus, notes?: string) {
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (notes !== undefined) patch.notes = notes;
    await this.rows(this.db.from("prospects").update(patch).eq("id", id));
  }
}
