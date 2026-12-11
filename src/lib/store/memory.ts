import { randomUUID } from "node:crypto";
import type {
  AgentRun, Alert, Business, LedgerEntry, MonitorCheck, Opportunity, Subscription, Task,
} from "../domain/types";
import type { Briefing, KnowledgeItem, Store } from "./store";
import { SEED_BUSINESSES, SEED_TASKS } from "./seed";
import { SEED_PROSPECTS, type Prospect, type ProspectStatus } from "../domain/services";

/**
 * In-memory store for demo mode and tests. Holds no real data: it starts with the
 * product list and the income-sprint tasks, and an empty ledger.
 */
export class MemoryStore implements Store {
  readonly mode = "demo" as const;
  businesses: Business[] = structuredClone(SEED_BUSINESSES);
  ledger: LedgerEntry[] = [];
  subs: Subscription[] = [];
  opps: Opportunity[] = [];
  tasks: Task[] = SEED_TASKS.map((t) => ({ ...t, id: randomUUID(), created_at: new Date().toISOString() }));
  alerts: Alert[] = [];
  checks: MonitorCheck[] = [];
  knowledge: KnowledgeItem[] = [];
  lessons: { lesson: string; applies_to: string[] }[] = [];
  runs: AgentRun[] = [];
  briefings: Briefing[] = [];
  prospects: Prospect[] = structuredClone(SEED_PROSPECTS);

  async listBusinesses() { return this.businesses; }
  async listLedger(sinceIso?: string) {
    return sinceIso ? this.ledger.filter((e) => e.occurred_at >= sinceIso) : this.ledger;
  }
  async addLedgerEntry(e: LedgerEntry) {
    if (e.external_id && this.ledger.some((x) => x.source === e.source && x.external_id === e.external_id)) return false;
    this.ledger.push({ ...e, id: randomUUID() });
    return true;
  }
  async listSubscriptions() { return this.subs; }
  async upsertSubscription(s: Subscription) {
    const i = this.subs.findIndex((x) => x.id === s.id);
    if (i >= 0) this.subs[i] = { ...this.subs[i], ...s };
    else this.subs.push(s);
  }
  async listOpportunities() { return this.opps; }
  async saveOpportunity(o: Opportunity) {
    const saved = { ...o, id: o.id ?? randomUUID() };
    const i = this.opps.findIndex((x) => x.id === saved.id);
    if (i >= 0) this.opps[i] = saved; else this.opps.push(saved);
    return saved;
  }
  async listTasks(filter?: { openOnly?: boolean }) {
    return filter?.openOnly ? this.tasks.filter((t) => t.status !== "done" && t.status !== "cancelled") : this.tasks;
  }
  async addTask(t: Task) {
    const saved = { ...t, id: randomUUID(), created_at: new Date().toISOString() };
    this.tasks.push(saved);
    return saved;
  }
  async listAlerts(filter?: { unsentOnly?: boolean; sinceIso?: string }) {
    return this.alerts.filter(
      (a) => (!filter?.unsentOnly || !a.sent_at) && (!filter?.sinceIso || (a.created_at ?? "") >= filter.sinceIso),
    );
  }
  async addAlert(a: Alert) {
    if (a.dedupe_key && this.alerts.some((x) => x.dedupe_key === a.dedupe_key)) return null;
    const saved = { ...a, id: randomUUID(), created_at: new Date().toISOString() };
    this.alerts.push(saved);
    return saved;
  }
  async markAlertSent(id: string) {
    const a = this.alerts.find((x) => x.id === id);
    if (a) a.sent_at = new Date().toISOString();
  }
  async addMonitorCheck(c: MonitorCheck) { this.checks.push(c); }
  async lastMonitorChecks(checkName: string, target: string, limit: number) {
    return this.checks
      .filter((c) => c.check_name === checkName && c.target === target)
      .sort((a, b) => b.checked_at.localeCompare(a.checked_at))
      .slice(0, limit);
  }
  async addKnowledge(k: KnowledgeItem) { this.knowledge.push({ ...k, id: randomUUID(), created_at: new Date().toISOString() }); }
  async listKnowledge(limit: number) { return this.knowledge.slice(-limit).reverse(); }
  async listLessons(limit: number) { return this.lessons.slice(-limit); }
  async startRun(r: AgentRun) {
    const id = randomUUID();
    this.runs.push({ ...r, id });
    return id;
  }
  async finishRun(id: string, patch: Partial<AgentRun>) {
    const r = this.runs.find((x) => x.id === id);
    if (r) Object.assign(r, patch);
  }
  async listRuns(sinceIso: string) { return this.runs.filter((r) => r.started_at >= sinceIso); }
  async saveBriefing(b: Briefing) {
    this.briefings = this.briefings.filter((x) => x.for_date !== b.for_date);
    this.briefings.push(b);
  }
  async latestBriefing() {
    return [...this.briefings].sort((a, b) => b.for_date.localeCompare(a.for_date))[0] ?? null;
  }

  async listProspects() { return this.prospects; }
  async setProspectStatus(id: string, status: ProspectStatus, notes?: string) {
    const p = this.prospects.find((x) => x.id === id);
    if (!p) return;
    p.status = status;
    if (notes !== undefined) p.notes = notes;
    p.updated_at = new Date().toISOString();
  }
}
