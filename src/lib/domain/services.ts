/**
 * Done-for-you services: the fast-cash track (priority 1). Offers and prices are from
 * docs/services.md (checked against 15 public Kenyan prices on 11 Dec 2026).
 * Prospects are from public directories (docs/prospects-2026-12-11.md). Peter sends every
 * message himself; agents never contact prospects.
 */

export type MessageKey = "A" | "B" | "C" | "D";
export type ProspectStatus = "new" | "checked" | "sent" | "replied" | "call_booked" | "won" | "lost" | "stop";
export const PROSPECT_STATUSES: ProspectStatus[] = ["new", "checked", "sent", "replied", "call_booked", "won", "lost", "stop"];

export interface Prospect {
  id: string;
  business_name: string;
  area: string;
  phone: string;
  evidence: string;
  source_url: string;
  website?: string | null;
  offer: string;
  message_key: MessageKey;
  status: ProspectStatus;
  notes?: string | null;
  updated_at?: string;
}

export const OFFERS = [
  { id: "launch-site", name: "Launch Site", price_kes: 20000, delivery: "5 working days" },
  { id: "pay-site", name: "Pay Site (M-Pesa)", price_kes: 45000, delivery: "10 working days" },
  { id: "booking", name: "Booking or WhatsApp automation", price_kes: 30000, delivery: "10 working days" },
  { id: "care-plan", name: "Care Plan", price_kes: 3500, delivery: "monthly (KES 5,000 for bots and booking)" },
] as const;

const PRODUCT_WORD: Record<string, string> = { "pay-food": "menu", "pay-spares": "spares", "pay-shop": "products" };

/** The exact first messages from docs/prospects-2026-12-11.md. */
export function firstMessage(p: Pick<Prospect, "business_name" | "message_key" | "website" | "offer">): string {
  const b = p.business_name;
  switch (p.message_key) {
    case "A":
      return `Hello, this is Peter from NodeZED Laboratories in Nairobi. I noticed ${b} has no website listed online. We build simple mobile websites for local businesses, with a WhatsApp button and Google Maps, live in 5 days for KES 20,000. You can see what we offer at nodezedlabs.com/services. Would a short chat this week be useful? If not, just reply "no" and I won't message again.`;
    case "B":
      return `Hello, this is Peter from NodeZED Laboratories. I tried to visit ${p.website ?? "your website"} today and it did not load, so patients searching for ${b} may not reach you. We can get a fast, mobile site back up in 5 days, with online booking if you want it. Details are at nodezedlabs.com/services. Happy to check what went wrong for free. Reply "no" if you'd rather I didn't follow up.`;
    case "C":
      return `Hello, this is Peter from NodeZED Laboratories. I saw ${b}'s website. Patients can't book online yet, as appointments go through the contact page. We set up online booking with time slots, M-Pesa deposits and reminders for KES 30,000, ready in 10 working days. Would you like a quick demo? Reply "no" and I won't message again.`;
    case "D": {
      const word = PRODUCT_WORD[p.offer] ?? "products";
      return `Hello, this is Peter from NodeZED Laboratories in Nairobi. We build websites where customers can see your ${word} and pay by M-Pesa or card straight into your account. Live in 10 working days for KES 45,000. See nodezedlabs.com/services. Would a short call this week help? Reply "no" and I won't message again.`;
    }
  }
}

/** Kenyan mobile numbers (07xx / 01xx / +2547xx) become wa.me links; landlines return null (call instead). */
export function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/[^0-9]/g, "");
  let n = digits;
  if (n.startsWith("0")) n = `254${n.slice(1)}`;
  if (!n.startsWith("254")) return null;
  const rest = n.slice(3);
  if (!/^(7|1)\d{8}$/.test(rest)) return null;
  return n;
}

export function whatsappLink(p: Prospect): string | null {
  const n = whatsappNumber(p.phone);
  if (!n) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(firstMessage(p))}`;
}

const L = (id: number, slug: string) => `https://www.businesslist.co.ke/company/${id}/${slug}`;

/** The first 20 prospects (public directory data; Peter checks each is still open before sending). */
export const SEED_PROSPECTS: Prospect[] = [
  { id: "p01", business_name: "Burhani Medical Services", area: "Wabera St, Thika", phone: "+254 734 570110", evidence: "No website on the listing; Facebook page only; listing updated 10 Oct 2024", source_url: L(96206, "burhani-medical-services"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p02", business_name: "The Dental Centre", area: "Regal Plaza, Westlands", phone: "0786 580791", evidence: "Has a site, but its footer says © 2022 and appointments only go through a contact page", source_url: L(112732, "the-dental-centre"), website: "thedentalcentre.co.ke", offer: "booking", message_key: "C", status: "new" },
  { id: "p03", business_name: "Suva Dental Care", area: "Fedha, Embakasi", phone: "0752 693540", evidence: "Listed site suvadentalcare.co.ke did not respond when checked on 11 Dec", source_url: L(145070, "suva-dental-care"), website: "suvadentalcare.co.ke", offer: "launch-site", message_key: "B", status: "new" },
  { id: "p04", business_name: "The Eastern Dental Practice", area: "Utawala, Eastern Bypass", phone: "0714 220 120", evidence: "Listed site easterndental.co.ke did not respond when checked on 11 Dec", source_url: L(143094, "theeasterndentalpractice"), website: "easterndental.co.ke", offer: "launch-site", message_key: "B", status: "new" },
  { id: "p05", business_name: "Moonlight Dental Centre", area: "Nairobi", phone: "020 4400282", evidence: "No website on the listing", source_url: L(145842, "moonlight-dental-centre"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p06", business_name: "Lavington Dental Suite", area: "Lavington Green, James Gichuru Rd", phone: "020 2338377", evidence: "No website on the listing", source_url: L(96687, "lavington-dental-suite"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p07", business_name: "Ascent Medmart", area: "Langata South Rd, Karen", phone: "+254 734 683710", evidence: "Only pharmacy on page 1 of its category without a website link", source_url: L(142842, "ascent-medmart"), offer: "pay-shop", message_key: "D", status: "new" },
  { id: "p08", business_name: "Perfectly Polished Nail & Beauty Parlor", area: "Savannah Rd, Donholm", phone: "0724 686524", evidence: "No website on the listing", source_url: L(112572, "perfectly-polished"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p09", business_name: "Dida Beauty Parlour & Salon", area: "Kasarani Biashara Centre", phone: "0726 865668", evidence: "No website on the listing", source_url: L(147189, "dida-beauty-parloursalon"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p10", business_name: "Nawiri Scents and Style", area: "Yaya Court, Chania Ave", phone: "0721 404525", evidence: "No website on the listing; sells scents", source_url: L(98018, "nawiri-scents-and-style"), offer: "pay-shop", message_key: "D", status: "new" },
  { id: "p11", business_name: "Ashleys Salon & Barber Shop", area: "Lower Kabete Rd", phone: "020 2327733", evidence: "No website on the listing", source_url: L(8377, "ashleys-salonbarber-shop"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p12", business_name: "Ciao Bella Nails & Beauty", area: "Bishop Magua Centre, Ngong Rd", phone: "020 8047404", evidence: "No website on the listing", source_url: L(97949, "ciao-bella-nailsbeauty"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p13", business_name: "Beauty Aromatic Spa & Unisex Salon", area: "Regal Plaza, Limuru Rd", phone: "+254 733 513833", evidence: "No website on the listing", source_url: L(8385, "beauty-aromatic-spaunisex-salon"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p14", business_name: "Chapati Clinic", area: "Nairobi", phone: "+254 746 728245", evidence: "No website on the listing (restaurant)", source_url: L(147330, "chapati-clinic"), offer: "pay-food", message_key: "D", status: "new" },
  { id: "p15", business_name: "Rucha Tyres", area: "Kirinyaga Rd, Nairobi", phone: "+254 724 256559", evidence: "No website on the listing; listed twice", source_url: L(146527, "rucha-tyres"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p16", business_name: "City Motorcycles & Auto Ltd", area: "Lords House, near Globe Roundabout", phone: "+254 714 426292", evidence: "No website on the listing", source_url: L(81968, "city-motorcycles-k-ltd"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p17", business_name: "Jaivis Auto Service Ltd", area: "Malakisi Rd, off Lunga Lunga Rd", phone: "+254 722 412911", evidence: "No website on the listing (garage)", source_url: L(40049, "jaivis-auto-service-ltd"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p18", business_name: "Generations Tyres Ltd", area: "Kenyatta Ave, Nakuru", phone: "+254 797 791610", evidence: "No website on the listing", source_url: L(38717, "generations-tyres-ltd"), offer: "launch-site", message_key: "A", status: "new" },
  { id: "p19", business_name: "Bhola Auto Spares & Services Ltd", area: "Biashara St, Nakuru", phone: "0722 344444", evidence: "No website on the listing", source_url: L(5823, "bhola-auto-sparesservices-ltd"), offer: "pay-spares", message_key: "D", status: "new" },
  { id: "p20", business_name: "Safari Motor Services", area: "Isaac Salat Rd, Kericho", phone: "+254 712 336841", evidence: "No website on the listing", source_url: L(5285, "safari-motor-services"), offer: "launch-site", message_key: "A", status: "new" },
];

export function offerName(offer: string): string {
  if (offer.startsWith("pay-")) return "Pay Site (M-Pesa)";
  return OFFERS.find((o) => o.id === offer)?.name ?? offer;
}
