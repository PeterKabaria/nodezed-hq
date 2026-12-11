import { describe, expect, it, vi } from "vitest";
import { runDailyBriefing } from "../src/lib/jobs/dailyBriefing";
import { runPortfolioReview } from "../src/lib/jobs/portfolio";
import { checkUptime } from "../src/lib/monitor/checks";
import { redact } from "../src/lib/notify";
import { MemoryStore } from "../src/lib/store/memory";

describe("daily briefing without Claude", () => {
  it("answers the daily question from rules and the task queue", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    vi.spyOn(console, "log").mockImplementation(() => {});
    const store = new MemoryStore();
    const res = await runDailyBriefing(store, new Date("2026-12-11T04:00:00Z"));
    expect(res.top).not.toBeNull();
    expect(res.body).toContain("THE DAILY QUESTION");
    expect(res.body).toContain("NEEDS YOU");
    expect(store.briefings).toHaveLength(1);
  });
});

describe("portfolio review", () => {
  it("proposes an allocation and moves no money", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const store = new MemoryStore();
    const res = await runPortfolioReview(store, new Date("2026-12-11T04:00:00Z"));
    expect(res.body).toContain("Nothing moves until you approve it");
  });
});

describe("uptime monitor", () => {
  it("raises an emergency after 3 failed checks", async () => {
    const store = new MemoryStore();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
    for (let i = 0; i < 3; i++) await checkUptime(store, ["https://example.test"], new Date(Date.UTC(2026, 11, 11, 4, i * 5)));
    vi.unstubAllGlobals();
    expect(store.alerts).toHaveLength(1);
    expect(store.alerts[0].severity).toBe("emergency");
  });
});

describe("redaction", () => {
  it("strips secrets from outgoing messages", () => {
    expect(redact("key sk_live_abcdefghijklmnop end")).toBe("key [redacted] end");
    expect(redact("sk-ant-api03-abcdefghijk")).toBe("[redacted]");
  });
});
