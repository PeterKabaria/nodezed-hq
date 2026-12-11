import { config } from "@/lib/config";
import { ruleCandidates } from "@/lib/domain/candidates";
import { priorityWeights } from "@/lib/domain/priorities";
import { rankActions } from "@/lib/domain/scoring";
import { CHARTERS } from "@/lib/agents/charters";
import { orgSnapshot } from "@/lib/jobs/state";
import { getStore } from "@/lib/store";
import { PROSPECT_STATUSES, offerName, whatsappLink } from "@/lib/domain/services";
import { updateProspectStatus } from "./actions";

export const dynamic = "force-dynamic";

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export default async function Dashboard() {
  const store = getStore();
  const now = new Date();
  const snap = await orgSnapshot(store, now);
  const briefing = await store.latestBriefing();
  const prospects = await store.listProspects();

  // The same rule-based ranking the daily job uses, recomputed live (no model call).
  const candidates = ruleCandidates({
    scorecards: snap.scorecards, openAlerts: snap.alerts, openTasks: snap.tasks, opportunities: snap.opportunities,
  });
  for (const t of snap.tasks.filter((x) => x.status === "open")) {
    const forPeter = t.assignee === "peter";
    candidates.push({
      title: t.title, owner: t.assignee, priority: t.priority, business_id: t.business_id,
      expected_monthly_net_gain_usd: t.priority === 1 ? 150 : 60, probability: 0.5,
      cash_cost_usd: t.cost_usd ?? 0, ai_cost_usd: forPeter ? 0 : 0.5, peter_minutes: forPeter ? 30 : 0,
      action_type: t.needs_approval ? "spend" : forPeter ? "physical_task" : "analysis",
    });
  }
  const weights = priorityWeights(config.orgStartDate, now);
  const ranked = rankActions(candidates, weights, config.peterMinuteValueUsd);
  const top = ranked[0];
  const peterTasks = snap.tasks.filter((t) => t.assignee === "peter");
  const teamTasks = snap.tasks.filter((t) => t.assignee !== "peter");
  const pipeline = ["discovered", "investigating", "validated", "approved", "building", "launched", "rejected"] as const;

  return (
    <main>
      <header className="top">
        <h1>NodeZED HQ</h1>
        <span className="muted small">
          {now.toLocaleString("en-GB", { timeZone: config.timezone, dateStyle: "full", timeStyle: "short" })} Nairobi
        </span>
      </header>

      {snap.mode === "demo" && (
        <div className="banner small">
          Demo mode: no database is connected, so status changes are lost on restart and the ledger is empty. Set SUPABASE_URL and
          SUPABASE_SERVICE_ROLE_KEY to go live.
        </div>
      )}

      <section className="panel question">
        <div className="muted small">The daily question: highest-value action today for sustainable net income</div>
        {top ? (
          <>
            <div className="action">{top.title}</div>
            <div className="small">
              Owner <b>{top.owner}</b> · Priority {top.priority} · Score {top.score} · Without you?{" "}
              <span className={`chip ${top.autonomous ? "yes" : "no"}`}>{top.autonomous ? "Yes" : `No: ${top.approval_reason}`}</span>
            </div>
          </>
        ) : (
          <div className="empty">No candidate actions.</div>
        )}
        <div className="muted small" style={{ marginTop: 8 }}>
          Priority weights now: fast income {Math.round(weights[1] * 100)}%, recurring {Math.round(weights[2] * 100)}%, long-term {Math.round(weights[3] * 100)}%
        </div>
      </section>

      <section className="grid kpis">
        <Kpi label="Revenue this month" value={usd(snap.thisMonth.revenue)} />
        <Kpi label="Net profit this month" value={usd(snap.thisMonth.net_profit)} />
        <Kpi label="Net profit last month" value={usd(snap.lastMonth.net_profit)} />
        <Kpi label="MRR" value={usd(snap.mrr)} />
        <Kpi label="Cash on ledger" value={usd(snap.cash)} />
        <Kpi label="AI spend / cap" value={`${usd(snap.aiSpend)} / ${usd(snap.aiCap)}`} />
      </section>

      <div className="grid two">
        <section className="panel">
          <h2>Needs you ({peterTasks.length})</h2>
          {peterTasks.length ? (
            <ul className="plain">
              {peterTasks.map((t) => (
                <li key={t.id}>
                  <b>{t.title}</b>
                  <div className="small muted">
                    {[t.why && `Why: ${t.why}`, t.where_ && `Where: ${t.where_}`, t.cost_usd != null && `Cost: ${usd(t.cost_usd)}`,
                      t.expected_outcome && `Outcome: ${t.expected_outcome}`, t.evidence_required && `Evidence: ${t.evidence_required}`,
                      t.due_on && `Due: ${t.due_on}`].filter(Boolean).join(" · ")}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="empty">Nothing needs you right now.</p>}
        </section>

        <section className="panel">
          <h2>Next best actions</h2>
          <table>
            <thead><tr><th>Action</th><th>Owner</th><th className="num">Score</th><th>Alone?</th></tr></thead>
            <tbody>
              {ranked.slice(0, 8).map((a, i) => (
                <tr key={i}>
                  <td>{a.title}</td><td>{a.owner}</td><td className="num">{a.score}</td>
                  <td><span className={`chip ${a.autonomous ? "yes" : "no"}`}>{a.autonomous ? "yes" : "no"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>Services: prospects to message ({prospects.filter((p) => p.status === "new" || p.status === "checked").length} not yet sent)</h2>
        <p className="small muted">
          Offers: Launch Site KES 20,000 · Pay Site (M-Pesa) KES 45,000 · Booking or WhatsApp automation KES 30,000 · Care Plan KES 3,500 a month.
          Check each business on Google Maps first. The WhatsApp button opens your own WhatsApp with the message filled in; nothing is sent until you press send.
          Never message anyone marked stop.
        </p>
        <table>
          <thead><tr><th>Business</th><th>Area</th><th>Offer</th><th>Evidence</th><th>Message</th><th>Status</th></tr></thead>
          <tbody>
            {prospects.map((p) => {
              const wa = whatsappLink(p);
              return (
                <tr key={p.id}>
                  <td><b>{p.business_name}</b></td>
                  <td className="small">{p.area}</td>
                  <td className="small">{offerName(p.offer)}</td>
                  <td className="small muted"><a href={p.source_url} target="_blank" rel="noreferrer">{p.evidence}</a></td>
                  <td className="small">
                    {p.status === "stop" ? "Do not contact" : wa
                      ? <a href={wa} target="_blank" rel="noreferrer">WhatsApp ({p.message_key})</a>
                      : <>Call {p.phone} (landline)</>}
                  </td>
                  <td>
                    <form key={`${p.id}-${p.status}`} action={updateProspectStatus} style={{ display: "flex", gap: 4 }}>
                      <input type="hidden" name="id" value={p.id} />
                      <select name="status" defaultValue={p.status}>
                        {PROSPECT_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                      </select>
                      <button type="submit">Save</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>Portfolio</h2>
        <table>
          <thead>
            <tr><th>Business</th><th>State</th><th>Verdict</th><th className="num">Net last month</th><th className="num">This month</th><th className="num">MRR</th><th className="num">Subscribers</th><th className="num">Payers 90d</th><th>Why</th></tr>
          </thead>
          <tbody>
            {snap.scorecards.map((s) => (
              <tr key={s.business.id}>
                <td>{s.business.name}</td>
                <td>{s.business.state}</td>
                <td><span className={`chip ${s.verdict}`}>{s.verdict.replace("_", " ")}</span></td>
                <td className="num">{usd(s.last_month.net_profit)}</td>
                <td className="num">{usd(s.this_month.net_profit)}</td>
                <td className="num">{usd(s.mrr_usd)}</td>
                <td className="num">{s.active_subscribers}</td>
                <td className="num">{s.paying_customers_90d}</td>
                <td className="small muted">{s.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid two" style={{ marginTop: 16 }}>
        <section className="panel">
          <h2>Opportunity pipeline</h2>
          <div className="small" style={{ marginBottom: 8 }}>
            {pipeline.map((st) => (
              <span key={st} className="chip" style={{ marginRight: 6 }}>
                {st} {snap.opportunities.filter((o) => o.stage === st).length}
              </span>
            ))}
          </div>
          {snap.opportunities.length ? (
            <table>
              <thead><tr><th>Opportunity</th><th>Market</th><th className="num">Score</th><th>Call</th></tr></thead>
              <tbody>
                {snap.opportunities.slice(0, 8).map((o) => (
                  <tr key={o.id}><td>{o.title}</td><td>{o.market}</td><td className="num">{o.total_score}</td><td>{o.recommendation}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="empty">The Radar has not run yet. It runs every Monday at 06:00.</p>}
        </section>

        <section className="panel">
          <h2>Alerts, last 7 days</h2>
          {snap.alerts.length ? (
            <ul className="plain">
              {snap.alerts.slice(0, 10).map((a) => (
                <li key={a.id}><span className={`chip ${a.severity}`}>{a.severity}</span> <b>{a.title}</b><div className="small muted">{a.body}</div></li>
              ))}
            </ul>
          ) : <p className="empty">No alerts.</p>}
        </section>
      </div>

      <div className="grid two" style={{ marginTop: 16 }}>
        <section className="panel">
          <h2>Executive team</h2>
          <table>
            <thead><tr><th>Role</th><th>Owns</th><th>Scored on</th><th className="num">Runs / cost this month</th></tr></thead>
            <tbody>
              {Object.values(CHARTERS).map((c) => {
                const runs = snap.runs.filter((r) => r.role === c.role);
                const cost = runs.reduce((t, r) => t + (r.cost_usd ?? 0), 0);
                return (
                  <tr key={c.role}>
                    <td>{c.title}</td><td className="small">{c.owns.join(", ")}</td><td className="small">{c.kpi}</td>
                    <td className="num">{runs.length} / {usd(cost)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <h2 style={{ marginTop: 16 }}>Team tasks ({teamTasks.length})</h2>
          {teamTasks.length ? (
            <ul className="plain small">{teamTasks.map((t) => <li key={t.id}>{t.title} <span className="muted">({t.assignee}, {t.status})</span></li>)}</ul>
          ) : <p className="empty">No open team tasks.</p>}
        </section>

        <section className="panel">
          <h2>Latest briefing {briefing ? `(${briefing.for_date})` : ""}</h2>
          {briefing ? <pre className="briefing">{briefing.body_markdown}</pre> : <p className="empty">No briefing yet. It goes out daily at 07:00.</p>}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 16 }}>
        <h2>Ledger, latest entries</h2>
        {snap.recentLedger.length ? (
          <table>
            <thead><tr><th>When</th><th>Business</th><th>Kind</th><th>Source</th><th className="num">Amount</th><th className="num">USD</th></tr></thead>
            <tbody>
              {snap.recentLedger.map((e) => (
                <tr key={e.id ?? `${e.source}:${e.external_id}`}>
                  <td className="small">{e.occurred_at.slice(0, 16).replace("T", " ")}</td>
                  <td>{e.business_id ?? "organisation"}</td><td>{e.kind}</td><td>{e.source}</td>
                  <td className="num">{e.currency} {(e.amount_minor / 100).toLocaleString()}</td>
                  <td className="num">{usd(e.amount_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="empty">No money recorded yet. Payments appear here once the Paystack webhook is connected.</p>}
      </section>
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel kpi">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  );
}
