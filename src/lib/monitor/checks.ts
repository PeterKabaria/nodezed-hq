import { config } from "../config";
import { inRange, monthStart } from "../domain/money";
import type { Store } from "../store";

/**
 * Deterministic monitors. No model calls: they run every few minutes for almost nothing,
 * write to the Brain and raise alerts only when a rule trips.
 */

export async function checkUptime(store: Store, urls = config.uptimeUrls, now = new Date()) {
  const out: { url: string; ok: boolean }[] = [];
  for (const url of urls) {
    let ok = false;
    let detail = "";
    try {
      const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15_000) });
      ok = res.status < 500;
      detail = `HTTP ${res.status}`;
    } catch (e) {
      detail = e instanceof Error ? e.message : String(e);
    }
    await store.addMonitorCheck({ check_name: "uptime", target: url, ok, detail, checked_at: now.toISOString() });
    out.push({ url, ok });

    // Alert when the last 3 checks (about 10 minutes at a 5-minute cadence) all failed.
    const recent = await store.lastMonitorChecks("uptime", url, 3);
    if (recent.length === 3 && recent.every((c) => !c.ok)) {
      const hour = now.toISOString().slice(0, 13);
      await store.addAlert({
        severity: "emergency",
        title: `${url} is down`,
        body: `${url} failed its last 3 checks (${detail}). Customers cannot reach it or pay.`,
        dedupe_key: `down:${url}:${hour}`,
      });
    }
  }
  return out;
}

export async function checkAiSpend(store: Store, now = new Date()) {
  const runs = await store.listRuns(monthStart(now));
  const spent = runs.reduce((t, r) => t + (r.cost_usd ?? 0), 0);
  const cap = config.aiMonthlyCapUsd;
  const month = now.toISOString().slice(0, 7);
  if (spent >= cap) {
    await store.addAlert({
      severity: "emergency", title: "AI spend cap reached",
      body: `Agents have spent $${spent.toFixed(2)} of the $${cap} monthly cap and are paused until next month or until you raise AI_MONTHLY_CAP_USD.`,
      dedupe_key: `spend100:${month}`,
    });
  } else if (spent >= cap * 0.8) {
    await store.addAlert({
      severity: "important", title: "AI spend at 80% of cap",
      body: `Agents have spent $${spent.toFixed(2)} of the $${cap} monthly cap.`,
      dedupe_key: `spend80:${month}`,
    });
  }
  return { spent: Math.round(spent * 100) / 100, cap };
}

/** Flags a day with no sales when at least 3 of the previous 7 days had sales. */
export async function checkRevenueDrop(store: Store, now = new Date()) {
  const dayMs = 86400_000;
  const startToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const ledger = (await store.listLedger(new Date(startToday - 8 * dayMs).toISOString())).filter((e) => e.kind === "revenue");
  const yesterday = inRange(ledger, new Date(startToday - dayMs).toISOString(), new Date(startToday).toISOString());
  let salesDays = 0;
  for (let i = 2; i <= 8; i++) {
    const day = inRange(ledger, new Date(startToday - i * dayMs).toISOString(), new Date(startToday - (i - 1) * dayMs).toISOString());
    if (day.length) salesDays++;
  }
  if (yesterday.length === 0 && salesDays >= 3) {
    await store.addAlert({
      severity: "important", title: "No sales yesterday",
      body: `No payments came in yesterday, although ${salesDays} of the 7 days before had sales. Check checkout and payment pages.`,
      dedupe_key: `nosales:${new Date(startToday - dayMs).toISOString().slice(0, 10)}`,
    });
    return { flagged: true, salesDays };
  }
  return { flagged: false, salesDays };
}

/** Sends emergencies to Telegram straight away. Other alerts wait for the daily briefing. */
export async function dispatchEmergencies(store: Store, send: (text: string) => Promise<boolean>) {
  const pending = (await store.listAlerts({ unsentOnly: true })).filter((a) => a.severity === "emergency");
  for (const a of pending) {
    const ok = await send(`EMERGENCY: ${a.title}\n\n${a.body}`);
    if (ok && a.id) await store.markAlertSent(a.id);
  }
  return pending.length;
}
