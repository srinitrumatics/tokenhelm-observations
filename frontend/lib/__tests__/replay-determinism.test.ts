import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { selectEvents, runningTotals, type ReplaySelection } from "@/lib/replay/engine";

/**
 * US3 — Replay determinism (T032). The same selection replayed twice yields an
 * identical event order and identical end totals (SC-002), ordered by
 * (timestamp, event_id).
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

const events = normalizeAll(
  readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)),
).events;

/** The session with the most events — guarantees a multi-event replay. */
function busiestSession(): ReplaySelection {
  const counts = new Map<string, number>();
  for (const e of events) counts.set(e.session_id, (counts.get(e.session_id) ?? 0) + 1);
  const [id] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return { type: "session", id };
}

describe("replay determinism", () => {
  const selection = busiestSession();

  it("produces an identical event order on repeated loads", () => {
    const a = selectEvents(events, selection).map((e) => e.event_id);
    const b = selectEvents(events, selection).map((e) => e.event_id);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(1);
  });

  it("orders by (timestamp, event_id) ascending", () => {
    const seq = selectEvents(events, selection);
    for (let i = 1; i < seq.length; i++) {
      const prev = seq[i - 1];
      const cur = seq[i];
      const tp = Date.parse(prev.timestamp);
      const tc = Date.parse(cur.timestamp);
      const ok = tp < tc || (tp === tc && prev.event_id <= cur.event_id);
      expect(ok).toBe(true);
    }
  });

  it("yields identical end totals on repeated replays", () => {
    const seq = selectEvents(events, selection);
    const t1 = runningTotals(seq, seq.length - 1);
    const t2 = runningTotals(seq, seq.length - 1);
    expect(t1).toEqual(t2);
  });
});
