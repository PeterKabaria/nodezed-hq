import { checkAiSpend, checkUptime, dispatchEmergencies } from "../monitor/checks";
import { sendTelegram } from "../notify";
import type { Store } from "../store";

/** Runs every few minutes. No model calls. The daily revenue check runs with the briefing. */
export async function runMonitor(store: Store, now = new Date()) {
  const uptime = await checkUptime(store, undefined, now);
  const spend = await checkAiSpend(store, now);
  const emergencies = await dispatchEmergencies(store, sendTelegram);
  return { uptime, spend, emergencies };
}
