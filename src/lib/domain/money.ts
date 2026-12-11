import type { Currency, LedgerEntry } from "./types";

/** Minor units per major unit. Paystack sends kobo-style amounts (x100) for both KES and USD. */
export const MINOR_PER_MAJOR: Record<Currency, number> = { KES: 100, USD: 100 };

export function toUsd(amountMinor: number, currency: Currency, kesPerUsd: number): number {
  const major = amountMinor / MINOR_PER_MAJOR[currency];
  const usd = currency === "USD" ? major : major / kesPerUsd;
  return Math.round(usd * 100) / 100;
}

export interface PnL {
  revenue: number;
  refunds: number;
  fees: number;
  expenses: number;
  /** Revenue minus refunds and fees. */
  net_revenue: number;
  /** Net revenue minus expenses. This is profit, never confuse it with revenue. */
  net_profit: number;
}

const ZERO: PnL = { revenue: 0, refunds: 0, fees: 0, expenses: 0, net_revenue: 0, net_profit: 0 };

/** Profit and loss in USD over the given entries. Capital movements are excluded. */
export function pnl(entries: LedgerEntry[]): PnL {
  const out = { ...ZERO };
  for (const e of entries) {
    switch (e.kind) {
      case "revenue": out.revenue += e.amount_usd; break;
      case "refund": out.refunds += e.amount_usd; break;
      case "fee": out.fees += e.amount_usd; break;
      case "expense": out.expenses += e.amount_usd; break;
      default: break;
    }
  }
  out.net_revenue = out.revenue - out.refunds - out.fees;
  out.net_profit = out.net_revenue - out.expenses;
  return roundAll(out);
}

export function inRange(entries: LedgerEntry[], fromIso: string, toIso: string): LedgerEntry[] {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  return entries.filter((e) => {
    const t = Date.parse(e.occurred_at);
    return t >= from && t < to;
  });
}

export function byBusiness(entries: LedgerEntry[]): Map<string | null, LedgerEntry[]> {
  const m = new Map<string | null, LedgerEntry[]>();
  for (const e of entries) {
    const list = m.get(e.business_id) ?? [];
    list.push(e);
    m.set(e.business_id, list);
  }
  return m;
}

/** Cash on hand from the ledger, including capital moved in and out. */
export function cashBalance(entries: LedgerEntry[]): number {
  let c = 0;
  for (const e of entries) {
    if (e.kind === "revenue" || e.kind === "capital_in") c += e.amount_usd;
    else c -= e.amount_usd;
  }
  return Math.round(c * 100) / 100;
}

export function monthStart(d: Date, monthsBack = 0): string {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - monthsBack, 1)).toISOString();
}

function roundAll(p: PnL): PnL {
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    revenue: r(p.revenue), refunds: r(p.refunds), fees: r(p.fees), expenses: r(p.expenses),
    net_revenue: r(p.net_revenue), net_profit: r(p.net_profit),
  };
}
