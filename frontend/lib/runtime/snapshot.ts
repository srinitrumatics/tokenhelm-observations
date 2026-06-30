import { computeSummary } from "@/lib/analytics/overview";
import type { ObservationEvent } from "@/lib/observation/event";
import { deriveActive } from "./deriveActive";
import type { RuntimeSnapshot } from "./types";

/**
 * buildRuntimeSnapshot — the offline-testable seam behind GET /api/runtime.
 *
 * costSummary is taken straight from computeSummary (the engine of record), so the
 * Runtime cost summary reconciles EXACTLY with the platform analytics for the same
 * event set (FR-007 / SC-010). Active lists come from the pure deriveActive projection.
 */
export function buildRuntimeSnapshot(
  events: ObservationEvent[],
  opts: { windowMinutes: number; source: string; liveAvailable: boolean; now?: string },
): RuntimeSnapshot {
  const summary = computeSummary(events);
  return {
    activity: deriveActive(events, opts.windowMinutes, opts.now),
    costSummary: {
      costByCurrency: summary.costByCurrency,
      totalTokens: summary.totalTokens,
      callCount: summary.callCount,
    },
    meta: { source: opts.source, liveAvailable: opts.liveAvailable },
  };
}
