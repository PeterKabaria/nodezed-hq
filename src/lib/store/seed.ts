import type { Business, Task } from "../domain/types";

/**
 * Starting portfolio, taken from the Marketing Team's product list (scanned 2026-11-30).
 * States are what that list says; nothing here is revenue data.
 * [Guess] launch dates are left empty until Peter confirms them.
 */
export const SEED_BUSINESSES: Business[] = [
  { id: "revit-addin", name: "NodeZED Revit Add-in", segment: "AEC", state: "building" },
  { id: "load-schedule", name: "Load Schedule Calculator", segment: "AEC", state: "live", url: "https://nodezed.com" },
  { id: "web-tools", name: "nodezed.com engineering web tools", segment: "AEC", state: "live", url: "https://nodezed.com" },
  { id: "timbrik", name: "Timbrik Studio (SketchUp)", segment: "AEC", state: "building" },
  { id: "studio", name: "NodeZED Studio", segment: "Builders", state: "building" },
  { id: "channelpilot", name: "ChannelPilot", segment: "Builders", state: "idea" },
  { id: "engineering-services", name: "Electrical design services", segment: "Services", state: "idea" },
];

/** The income sprint from the blueprint, as the first tasks in the queue. */
export const SEED_TASKS: Task[] = [
  {
    title: "Run one real $1 Paystack payment, renewal and cancellation on the Load Schedule Calculator",
    assignee: "peter",
    status: "open",
    priority: 1,
    business_id: "load-schedule",
    why: "No income work counts until checkout is proven to take real money",
    where_: "nodezed.com, from your phone or laptop",
    materials: "A card or M-Pesa with at least $1",
    cost_usd: 1,
    expected_outcome: "Payment shows in Paystack and in the HQ ledger within a minute",
    evidence_required: "Paystack reference number",
    needs_approval: true,
    approval_reason: "Spends money",
    created_by: "ceo",
  },
  {
    title: "Pick the hero product for the first 4 weeks",
    assignee: "peter",
    status: "open",
    priority: 1,
    why: "One focused push beats ten small ones on 6 to 8 hours a week",
    expected_outcome: "One product named as hero; the Growth team briefs a campaign for it",
    evidence_required: "Reply in the project thread",
    needs_approval: false,
    created_by: "ceo",
  },
  {
    title: "Draft a done-for-you load schedule and cable sizing service offer with prices",
    assignee: "ceo",
    status: "open",
    priority: 1,
    business_id: "engineering-services",
    expected_outcome: "One-page offer and price list ready for Peter to review",
    needs_approval: false,
    created_by: "ceo",
  },
];
