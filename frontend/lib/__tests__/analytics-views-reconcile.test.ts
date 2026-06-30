import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { assertReconciles } from "./reconcile";
import { DIMENSIONS, buildAnalyticsView, reconcileSet } from "@/lib/analytics-view";

/**
 * US2 — Analytics view reconciliation (T024). Each dimension's chart-ready groups
 * (+ unattributed) MUST sum to the same global cost the engine of record reports —
 * zero mismatch (FR-007 / SC-010). The adapters introduce no independent aggregation.
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

function loadEvents() {
  const raw = readFileSync(FIXTURE, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  return normalizeAll(raw).events;
}

describe("analytics views reconcile to the engine of record", () => {
  const events = loadEvents();

  it("has a non-trivial fixture", () => {
    expect(events.length).toBeGreaterThan(0);
  });

  for (const dimension of DIMENSIONS) {
    it(`dimension '${dimension}' groups + unattributed == global cost`, () => {
      const view = buildAnalyticsView(dimension, events);
      const usd = view.global.USD;
      expect(usd).toBeDefined();
      assertReconciles(reconcileSet(view), usd, `Σ ${dimension} groups`);
    });
  }
});
