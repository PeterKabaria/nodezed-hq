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
  { id: "web-services", name: "Done-for-you websites and automation", segment: "Services", state: "live", url: "https://www.nodezedlabs.com/services" },
  { id: "engineering-services", name: "Electrical design services", segment: "Services", state: "idea" },
];

/** The income sprint: the services track first (decided 11 Dec 2026), then the payment test. */
export const SEED_TASKS: Task[] = [
  {
    title: "Send the first 10 service messages yourself (see Services prospects below)",
    assignee: "peter",
    status: "open",
    priority: 1,
    business_id: "web-services",
    why: "Done-for-you websites are the fastest route to the first KES 80,000 checkpoint",
    where_: "Your own WhatsApp. Spend about 2 minutes on Google Maps first to check each business is still open and still has no working site",
    materials: "Phone with WhatsApp; offers and prices in docs/services.md",
    cost_usd: 0,
    expected_outcome: "At least one call booked; one Launch Site sold at KES 20,000",
    evidence_required: "Status updated for each prospect on this dashboard",
    needs_approval: false,
    created_by: "ceo",
  },
  {
    title: "Run one real $1 Paystack payment, renewal and cancellation on the Load Schedule Calculator",
    assignee: "peter",
    status: "open",
    priority: 1,
    business_id: "load-schedule",
    why: "No income work counts until checkout is proven to take real money",
    where_: "nodezedlabs.com, from your phone or laptop",
    materials: "A card or M-Pesa with at least $1",
    cost_usd: 1,
    expected_outcome: "Payment shows in Paystack and in the HQ ledger within a minute",
    evidence_required: "Paystack reference number",
    needs_approval: true,
    approval_reason: "Spends money",
    created_by: "ceo",
  },

];
