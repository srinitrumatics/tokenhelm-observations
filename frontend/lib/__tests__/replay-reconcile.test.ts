import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { computeSummary } from "@/lib/analytics/overview";
import { selectEvents, runningTotals } from "@/lib/replay/engine";

/**
 * US3 — Replay reconciliation (T033). The running totals at the final position equal
 * computeSummary over the full selection — replay never invents its own numbers
 * (FR-007 / SC-010).
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

const events = normalizeAll(
  readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)),
).events;

describe("replay running totals reconcile", () => {
  it("end-of-replay totals equal computeSummary over the selection", () => {
    const seq = selectEvents(events, { type: "workflow", id: "wf-alpha" });
    expect(seq.length).toBeGreaterThan(0);

    const end = runningTotals(seq, seq.length - 1);
    const summary = computeSummary(seq);

    expect(end.costByCurrency).toEqual(summary.costByCurrency);
    expect(end.totalTokens).toBe(summary.totalTokens);
    expect(end.callCount).toBe(summary.callCount);
  });

  it("position -1 yields empty totals", () => {
    const seq = selectEvents(events, { type: "workflow", id: "wf-alpha" });
    const start = runningTotals(seq, -1);
    expect(start.callCount).toBe(0);
    expect(start.totalTokens).toBe(0);
  });
});
