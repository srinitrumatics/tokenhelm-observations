import { sortEvents } from "@/lib/observation/event-source";
import { computeSummary } from "@/lib/analytics/overview";
import type { ObservationEvent } from "@/lib/observation/event";
import type { RuntimeCostSummary } from "@/lib/runtime/types";

/**
 * Replay engine (US3) — pure, deterministic core. Events are selected and ordered by
 * the canonical (timestamp, event_id) sort (the SAME `sortEvents` analytics uses), so
 * replay order == analytics order and the same selection always replays identically
 * (SC-002). Running totals are computed through `computeSummary`, so any position's
 * totals reconcile with the engine of record (FR-007).
 */

export interface ReplaySelection {
  type: "session" | "workflow";
  id: string;
}

export type Lane = "workflow" | "agent" | "prompt" | "tool" | "model" | "response";

export interface TimelineNode {
  event_id: string;
  t: string;
  lane: Lane;
  label: string;
  agent: string;
  prompt: string;
  cost: string;
  tokens: number;
  latency_ms: number;
  status: string;
}

/** Events belonging to a selection, in deterministic replay order. */
export function selectEvents(
  events: ObservationEvent[],
  selection: ReplaySelection,
): ObservationEvent[] {
  const matched = events.filter((e) =>
    selection.type === "session" ? e.session_id === selection.id : e.workflow_id === selection.id,
  );
  return sortEvents(matched);
}

/** Per-event lane in the execution chain. Tool calls vs model calls; last = response. */
export function laneOf(e: ObservationEvent, isLast: boolean): Lane {
  if (e.tool_name) return "tool";
  if (isLast) return "response";
  return "model";
}

export function toTimeline(events: ObservationEvent[]): TimelineNode[] {
  return events.map((e, i) => ({
    event_id: e.event_id,
    t: e.timestamp,
    lane: laneOf(e, i === events.length - 1),
    label: e.tool_name ? `tool:${e.tool_name}` : e.model,
    agent: e.agent,
    prompt: e.prompt,
    cost: e.cost,
    tokens: e.total_tokens,
    latency_ms: e.latency_ms,
    status: e.status,
  }));
}

/** Reconciled running totals for events[0..position] (position -1 = nothing yet). */
export function runningTotals(events: ObservationEvent[], position: number): RuntimeCostSummary {
  const slice = position < 0 ? [] : events.slice(0, position + 1);
  const s = computeSummary(slice);
  return { costByCurrency: s.costByCurrency, totalTokens: s.totalTokens, callCount: s.callCount };
}

export function clampPosition(position: number, length: number): number {
  if (length === 0) return -1;
  return Math.max(-1, Math.min(position, length - 1));
}
