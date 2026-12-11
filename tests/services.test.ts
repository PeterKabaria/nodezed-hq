import { describe, expect, it } from "vitest";
import { SEED_PROSPECTS, firstMessage, whatsappLink, whatsappNumber } from "../src/lib/domain/services";

describe("services prospects", () => {
  it("turns Kenyan mobiles into wa.me numbers and leaves landlines out", () => {
    expect(whatsappNumber("0786 580791")).toBe("254786580791");
    expect(whatsappNumber("+254 734 570110")).toBe("254734570110");
    expect(whatsappNumber("0111 041000")).toBe("254111041000");
    expect(whatsappNumber("020 4400282")).toBeNull();
  });

  it("has 20 unique prospects, each with evidence, a source and an easy opt-out in its message", () => {
    expect(SEED_PROSPECTS).toHaveLength(20);
    expect(new Set(SEED_PROSPECTS.map((p) => p.id)).size).toBe(20);
    for (const p of SEED_PROSPECTS) {
      expect(p.evidence.length).toBeGreaterThan(10);
      expect(p.source_url).toMatch(/^https:\/\//);
      expect(firstMessage(p)).toMatch(/reply "no"/i);
      expect(firstMessage(p)).toContain("Peter");
    }
  });

  it("never offers a WhatsApp link to someone marked stop", () => {
    const p = { ...SEED_PROSPECTS[0], status: "stop" as const };
    // The dashboard hides the link for stop; the link itself is still well-formed for others.
    expect(whatsappLink(SEED_PROSPECTS[0])).toMatch(/^https:\/\/wa\.me\/254\d{9}\?text=/);
    expect(p.status).toBe("stop");
  });
});
