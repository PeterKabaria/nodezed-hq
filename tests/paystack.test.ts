import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { handlePaystackEvent, verifyPaystackSignature } from "../src/lib/monitor/paystack";
import { MemoryStore } from "../src/lib/store/memory";

describe("paystack webhook", () => {
  it("verifies the HMAC-SHA512 signature", () => {
    const body = JSON.stringify({ event: "charge.success" });
    const sig = createHmac("sha512", "sk_test_x").update(body).digest("hex");
    expect(verifyPaystackSignature(body, sig, "sk_test_x")).toBe(true);
    expect(verifyPaystackSignature(body, sig, "sk_test_y")).toBe(false);
    expect(verifyPaystackSignature(body, null, "sk_test_x")).toBe(false);
  });

  it("records revenue and fees once, even when Paystack retries", async () => {
    const store = new MemoryStore();
    const evt = {
      event: "charge.success",
      data: { reference: "ref1", amount: 3000, fees: 117, currency: "USD", paid_at: "2026-12-10T08:00:00Z",
        customer: { customer_code: "CUS_1", email: "a@b.c" }, metadata: { business_id: "load-schedule" } },
    };
    await handlePaystackEvent(store, evt);
    await handlePaystackEvent(store, evt);
    expect(store.ledger.map((e) => [e.kind, e.amount_usd])).toEqual([["revenue", 30], ["fee", 1.17]]);
    expect(store.ledger[0].customer_ref).toMatch(/^[0-9a-f]{16}$/); // hashed, no raw email
  });

  it("raises an emergency alert on a chargeback", async () => {
    const store = new MemoryStore();
    await handlePaystackEvent(store, { event: "charge.dispute.create", data: { id: 9, transaction: { reference: "r" } } });
    expect(store.alerts[0]).toMatchObject({ severity: "emergency", title: "Chargeback opened" });
  });

  it("alerts when a payment has no product mapping", async () => {
    const store = new MemoryStore();
    await handlePaystackEvent(store, { event: "charge.success", data: { reference: "r2", amount: 100, currency: "KES" } });
    expect(store.alerts[0].title).toBe("Payment with no product mapping");
  });
});
