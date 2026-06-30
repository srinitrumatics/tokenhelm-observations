import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { computeSummary } from "@/lib/analytics/overview";
import { buildRuntimeSnapshot } from "@/lib/runtime/snapshot";

/**
 * US1 — Runtime reconciliation (T014). The Runtime snapshot's costSummary MUST equal
 * computeSummary over the same events (the engine of record) — zero mismatch
 * (FR-007 / SC-010).
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

describe("runtime snapshot reconciliation", () => {
  it("costSummary equals computeSummary for the same event set", () => {
    const raw = readFileSync(FIXTURE, "utf8")
      .split(/\r?\n/)
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    const { events } = normalizeAll(raw);
    expect(events.length).toBeGreaterThan(0);

    const summary = computeSummary(events);
    const snap = buildRuntimeSnapshot(events, {
      windowMinutes: 5,
      source: "test",
      liveAvailable: true,
    });

    expect(snap.costSummary.costByCurrency).toEqual(summary.costByCurrency);
    expect(snap.costSummary.totalTokens).toBe(summary.totalTokens);
    expect(snap.costSummary.callCount).toBe(summary.callCount);
  });
});
