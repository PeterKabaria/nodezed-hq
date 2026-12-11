import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { toUsd } from "../domain/money";
import type { Currency, LedgerEntry } from "../domain/types";
import type { Store } from "../store";
import { config } from "../config";

/** Paystack signs each webhook with HMAC-SHA512 of the raw body, keyed by the secret key. */
export function verifyPaystackSignature(rawBody: string, signature: string | null, secretKey: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", secretKey).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Customer identifiers are hashed before storage so the Brain holds no raw personal data. */
export function customerRef(codeOrEmail: string | undefined): string | undefined {
  if (!codeOrEmail) return undefined;
  return createHash("sha256").update(codeOrEmail.toLowerCase()).digest("hex").slice(0, 16);
}

interface PaystackEvent {
  event: string;
  data: Record<string, any>;
}

export function businessFor(data: Record<string, any>, planMap: Record<string, string>): string | null {
  const metaBiz = data?.metadata?.business_id;
  if (typeof metaBiz === "string") return metaBiz;
  const planCode = data?.plan?.plan_code ?? data?.plan_code ?? data?.subscription?.plan?.plan_code;
  if (planCode && planMap[planCode]) return planMap[planCode];
  return null;
}

/**
 * Turn one Paystack event into ledger entries, subscription updates and alerts.
 * Every write is idempotent, so Paystack's retries are safe.
 */
export async function handlePaystackEvent(store: Store, evt: PaystackEvent, now = new Date()) {
  const d = evt.data ?? {};
  const business_id = businessFor(d, config.paystackPlanMap);
  const currency = (String(d.currency ?? "KES").toUpperCase() === "USD" ? "USD" : "KES") as Currency;
  const cust = customerRef(d.customer?.customer_code ?? d.customer?.email);
  const at = d.paid_at ?? d.paidAt ?? d.created_at ?? d.createdAt ?? now.toISOString();
  const usd = (minor: number) => toUsd(minor, currency, config.kesPerUsd);
  const results: string[] = [];

  switch (evt.event) {
    case "charge.success": {
      const amount = Number(d.amount ?? 0);
      const entry: LedgerEntry = {
        occurred_at: at, business_id, kind: "revenue", amount_minor: amount, currency,
        amount_usd: usd(amount), category: "sale", customer_ref: cust, source: "paystack",
        external_id: `charge:${d.reference}`, description: d.plan?.name ?? d.metadata?.product ?? "Paystack charge",
      };
      if (await store.addLedgerEntry(entry)) results.push("revenue");
      const fees = Number(d.fees ?? 0);
      if (fees > 0) {
        await store.addLedgerEntry({
          occurred_at: at, business_id, kind: "fee", amount_minor: fees, currency, amount_usd: usd(fees),
          category: "paystack_fee", source: "paystack", external_id: `fee:${d.reference}`,
        });
      }
      if (!business_id) {
        await store.addAlert({
          severity: "important",
          title: "Payment with no product mapping",
          body: `Paystack charge ${d.reference} could not be matched to a product. Add its plan code to PAYSTACK_PLAN_MAP.`,
          dedupe_key: `unmapped:${d.reference}`,
        });
      }
      break;
    }
    case "refund.processed": {
      const amount = Number(d.amount ?? 0);
      await store.addLedgerEntry({
        occurred_at: at, business_id, kind: "refund", amount_minor: amount, currency, amount_usd: usd(amount),
        customer_ref: cust, source: "paystack", external_id: `refund:${d.id ?? d.transaction_reference}`,
      });
      await store.addAlert({
        severity: "important", title: "Refund processed",
        body: `A refund of ${currency} ${amount / 100} went out${business_id ? ` on ${business_id}` : ""}.`,
        dedupe_key: `refund:${d.id ?? d.transaction_reference}`,
      });
      results.push("refund");
      break;
    }
    case "charge.dispute.create": {
      await store.addAlert({
        severity: "emergency", title: "Chargeback opened",
        body: `A customer disputed a payment (${d.transaction?.reference ?? "unknown reference"}). Respond in Paystack before the deadline.`,
        dedupe_key: `dispute:${d.id}`,
      });
      results.push("dispute");
      break;
    }
    case "subscription.create":
    case "subscription.not_renew":
    case "subscription.disable":
    case "subscription.expiring_cards": {
      const status =
        evt.event === "subscription.create" ? "active"
        : evt.event === "subscription.not_renew" ? "non-renewing"
        : evt.event === "subscription.disable" ? "cancelled" : "attention";
      if (d.subscription_code) {
        await store.upsertSubscription({
          id: d.subscription_code, business_id, customer_ref: cust ?? "unknown", status,
          plan_amount_usd: d.amount ? usd(Number(d.amount)) : undefined,
          started_at: evt.event === "subscription.create" ? at : undefined,
          cancelled_at: status === "cancelled" ? at : undefined,
        });
      }
      results.push(`subscription:${status}`);
      break;
    }
    case "invoice.payment_failed": {
      await store.addAlert({
        severity: "important", title: "Renewal payment failed",
        body: `A subscription renewal failed${business_id ? ` on ${business_id}` : ""}. The failed-payment email sequence should follow up.`,
        dedupe_key: `invoice_failed:${d.invoice_code ?? d.id}`,
      });
      results.push("payment_failed");
      break;
    }
    default:
      results.push(`ignored:${evt.event}`);
  }
  return results;
}
