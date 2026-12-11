import type { Store } from "../store";
import { runDailyBriefing } from "./dailyBriefing";
import { runMonitor } from "./monitor";
import { runPortfolioReview } from "./portfolio";
import { runRadar } from "./radar";

export const JOBS = {
  "daily-briefing": (s: Store) => runDailyBriefing(s),
  monitor: (s: Store) => runMonitor(s),
  radar: (s: Store) => runRadar(s),
  "portfolio-review": (s: Store) => runPortfolioReview(s),
} as const;

export type JobName = keyof typeof JOBS;

export function isJobName(name: string): name is JobName {
  return Object.hasOwn(JOBS, name);
}
