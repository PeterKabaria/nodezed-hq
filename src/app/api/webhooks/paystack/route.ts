import { config } from "@/lib/config";
import { handlePaystackEvent, verifyPaystackSignature } from "@/lib/monitor/paystack";
import { getStore } from "@/lib/store";

/** Paystack webhook. Set this URL in Paystack: Settings > API Keys & Webhooks. */
export async function POST(request: Request) {
  if (!config.paystackSecretKey) return new Response("Paystack not configured", { status: 503 });
  const raw = await request.text();
  if (!verifyPaystackSignature(raw, request.headers.get("x-paystack-signature"), config.paystackSecretKey)) {
    return new Response("Bad signature", { status: 401 });
  }
  let event: { event: string; data: Record<string, unknown> };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const results = await handlePaystackEvent(getStore(), event);
  return Response.json({ ok: true, results });
}
