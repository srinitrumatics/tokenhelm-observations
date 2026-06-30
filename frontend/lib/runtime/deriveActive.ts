import Decimal from "decimal.js";
import { isPriced, type ObservationEvent } from "@/lib/observation/event";
import type { ActiveEntity, ActiveKind, RuntimeActivity } from "./types";

/**
 * deriveActive — pure projection of events → "what is active now" (FR-002/FR-004).
 *
 * "now" is the max event timestamp in the set (so it works the same on a static log
 * and on a live tail). An entity is "active" if it has an event within the rolling
 * window `[now - windowMinutes, now]`. The UI never invents runtime state not in the
 * stream. Cost is summed with decimal.js from priced events only (Constitution V).
 */

const KIND_KEY: Record<ActiveKind, (e: ObservationEvent) => string | null> = {
  workflow: (e) => e.workflow_id,
  agent: (e) => (e.attribution_status === "complete" ? e.agent : null),
  session: (e) => (e.session_id && e.session_id !== "unknown" ? e.session_id : null),
  model: (e) => e.model,
};

function maxTimestamp(events: ObservationEvent[]): string | null {
  let best: string | null = null;
  let bestMs = -Infinity;
  for (const e of events) {
    const t = Date.parse(e.timestamp);
    if (t > bestMs) {
      bestMs = t;
      best = e.timestamp;
    }
  }
  return best;
}

function activeEntitiesFor(
  events: ObservationEvent[],
  kind: ActiveKind,
  nowMs: number,
  windowMs: number,
): ActiveEntity[] {
  const keyOf = KIND_KEY[kind];
  const buckets = new Map<string, { last: number; lastIso: string; calls: number; cost: Decimal }>();

  for (const e of events) {
    const key = keyOf(e);
    if (!key) continue;
    const t = Date.parse(e.timestamp);
    let b = buckets.get(key);
    if (!b) {
      b = { last: -Infinity, lastIso: e.timestamp, calls: 0, cost: new Decimal(0) };
      buckets.set(key, b);
    }
    b.calls++;
    if (isPriced(e)) b.cost = b.cost.plus(new Decimal(e.cost));
    if (t > b.last) {
      b.last = t;
      b.lastIso = e.timestamp;
    }
  }

  const out: ActiveEntity[] = [];
  for (const [key, b] of buckets) {
    out.push({
      kind,
      key,
      lastActivity: b.lastIso,
      callCount: b.calls,
      cost: b.cost.toString(),
      status: nowMs - b.last <= windowMs ? "active" : "idle",
    });
  }
  // Active first, then most-recent activity.
  out.sort((a, b) => {
    if (a.status !== b.status) return a.status === "active" ? -1 : 1;
    return Date.parse(b.lastActivity) - Date.parse(a.lastActivity);
  });
  return out;
}

export function deriveActive(
  events: ObservationEvent[],
  windowMinutes: number,
  nowIso?: string,
): RuntimeActivity {
  const now = nowIso ?? maxTimestamp(events) ?? new Date(0).toISOString();
  const nowMs = Date.parse(now);
  const windowMs = windowMinutes * 60_000;
  return {
    windowMinutes,
    now,
    runningWorkflows: activeEntitiesFor(events, "workflow", nowMs, windowMs).filter((e) => e.status === "active"),
    activeAgents: activeEntitiesFor(events, "agent", nowMs, windowMs).filter((e) => e.status === "active"),
    activeSessions: activeEntitiesFor(events, "session", nowMs, windowMs).filter((e) => e.status === "active"),
    currentModels: activeEntitiesFor(events, "model", nowMs, windowMs).filter((e) => e.status === "active"),
  };
}
