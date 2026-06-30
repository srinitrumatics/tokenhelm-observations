import { normalize } from "@/lib/observation/normalize";
import type { ObservationEvent } from "@/lib/observation/event";

/**
 * Test factory — builds a valid canonical raw record (and its normalized
 * ObservationEvent) with sensible defaults, overridable per field. Defaults yield
 * attribution_status="complete" (prompt+agent+session present) and priced=true.
 */
let seq = 0;

export function rawEvent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  seq += 1;
  return {
    event_id: `e${seq}`,
    timestamp: "2026-06-20T10:00:00+00:00",
    provider: "gemini",
    model: "gemini-3-flash-preview",
    request_id: `r${seq}`,
    session_id: "s1",
    workflow_id: "wf-alpha",
    agent: "coordinator",
    parent_agent: null,
    prompt: "route",
    input_tokens: 100,
    output_tokens: 20,
    total_tokens: 120,
    latency_ms: 100,
    cost: "0.0010",
    currency: "USD",
    status: "success",
    attribution_status: "complete",
    metadata: { priced: true },
    ...overrides,
  };
}

export function makeEvent(overrides: Record<string, unknown> = {}): ObservationEvent {
  const ev = normalize(rawEvent(overrides));
  if (!ev) throw new Error("make-event: normalize returned null");
  return ev;
}
