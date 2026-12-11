import type { Priority } from "./types";

/**
 * Weight given to each financial priority in the daily scoring.
 * 1 = fast extra income, 2 = recurring revenue, 3 = long-term assets.
 * The schedule shifts from fast cash to durable income as the organisation ages.
 * [Guess] from the blueprint; the CFO proposes changes and Peter approves them.
 */
export const WEIGHT_SCHEDULE: { fromMonth: number; weights: Record<Priority, number> }[] = [
  { fromMonth: 0, weights: { 1: 0.6, 2: 0.3, 3: 0.1 } },
  { fromMonth: 3, weights: { 1: 0.4, 2: 0.4, 3: 0.2 } },
  { fromMonth: 9, weights: { 1: 0.25, 2: 0.4, 3: 0.35 } },
];

export function monthsBetween(startIso: string, now: Date): number {
  const start = new Date(startIso);
  return (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + (now.getUTCMonth() - start.getUTCMonth());
}

export function priorityWeights(orgStartIso: string, now: Date = new Date()): Record<Priority, number> {
  const age = Math.max(0, monthsBetween(orgStartIso, now));
  let current = WEIGHT_SCHEDULE[0].weights;
  for (const step of WEIGHT_SCHEDULE) if (age >= step.fromMonth) current = step.weights;
  return current;
}
