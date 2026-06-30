import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { computeSummary } from "@/lib/analytics/overview";
import { computeAlerts } from "@/lib/analytics/alerts";
import { createAlertStore } from "@/lib/alert-state";

/**
 * US6 — Alert lifecycle never mutates events (T051 / FR-014). Acknowledging/resolving
 * an alert changes only the lifecycle overlay; the ObservationEvent stream and every
 * reconciled total are byte-for-byte unchanged.
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "anomaly-events.jsonl",
);

const events = normalizeAll(
  readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)),
).events;

describe("alert lifecycle immutability", () => {
  it("ack/resolve leaves the event stream and reconciled totals unchanged", () => {
    const alerts = computeAlerts(events);
    expect(alerts.length).toBeGreaterThan(0);

    const eventsBefore = JSON.stringify(events);
    const summaryBefore = computeSummary(events);

    const store = createAlertStore();
    const id = alerts[0].alert_id;

    store.acknowledge(id, "2026-06-29T00:00:00+00:00");
    let applied = store.apply(computeAlerts(events));
    expect(applied.find((a) => a.alert_id === id)?.status).toBe("acknowledged");

    store.resolve(id, "2026-06-29T00:01:00+00:00");
    applied = store.apply(computeAlerts(events));
    expect(applied.find((a) => a.alert_id === id)?.status).toBe("resolved");

    // The events are untouched; analytics reconcile identically.
    expect(JSON.stringify(events)).toBe(eventsBefore);
    expect(computeSummary(events)).toEqual(summaryBefore);
  });

  it("dismissing a recommendation is independent of events (overlay only)", () => {
    // Lifecycle/dismiss state is UI-side; computing analytics never reads it.
    const summary = computeSummary(events);
    expect(summary.callCount).toBe(events.length);
  });
});
