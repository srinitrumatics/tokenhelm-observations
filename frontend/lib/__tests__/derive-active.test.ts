import { describe, it, expect } from "vitest";
import { deriveActive } from "@/lib/runtime/deriveActive";
import { makeEvent } from "./stubs/make-event";

/**
 * US1 — deriveActive (T013). An entity is "active" only if it has an event within the
 * rolling window relative to `now` (max event timestamp). FR-004.
 */

const NOW = "2026-06-20T10:00:00+00:00";

describe("deriveActive", () => {
  it("includes only entities within the 5-minute window", () => {
    const recent = makeEvent({
      event_id: "r",
      workflow_id: "wf-recent",
      agent: "agent-recent",
      session_id: "sess-recent",
      timestamp: "2026-06-20T09:58:00+00:00", // 2 min before now
    });
    const stale = makeEvent({
      event_id: "o",
      workflow_id: "wf-stale",
      agent: "agent-stale",
      session_id: "sess-stale",
      timestamp: "2026-06-20T09:50:00+00:00", // 10 min before now
    });

    const act = deriveActive([recent, stale], 5, NOW);

    expect(act.runningWorkflows.map((e) => e.key)).toContain("wf-recent");
    expect(act.runningWorkflows.map((e) => e.key)).not.toContain("wf-stale");
    expect(act.activeAgents.map((e) => e.key)).toContain("agent-recent");
    expect(act.activeSessions.map((e) => e.key)).toContain("sess-recent");
  });

  it("uses the max event timestamp as 'now' when none is provided", () => {
    const e = makeEvent({ event_id: "1", workflow_id: "wf1", timestamp: NOW });
    const act = deriveActive([e], 5);
    expect(act.now).toBe(NOW);
    expect(act.runningWorkflows.map((x) => x.key)).toContain("wf1");
  });

  it("returns empty active lists for an empty event set", () => {
    const act = deriveActive([], 5);
    expect(act.runningWorkflows).toEqual([]);
    expect(act.currentModels).toEqual([]);
  });
});
