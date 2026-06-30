# Phase 1 Data Model: AI Runtime OS Frontend

**Nature of this model**: This feature stores **nothing**. Every entity below is a **derived
view-model or UI/client state** projected from the immutable `ObservationEvent` stream and the
platform's `lib/analytics` outputs. The canonical `ObservationEvent` (defined in
`frontend/lib/observation/event.ts`) is the only source of record and is **read-only** here. Field
names reuse the canonical schema verbatim to avoid drift.

---

## Source of truth (reused, unchanged)

### ObservationEvent (canonical — `lib/observation/event.ts`)
Immutable. Key fields consumed by the UI: `event_id`, `timestamp`, `provider`, `model`,
`request_id`, `session_id`, `conversation_id`, `workflow_id`, `agent`, `parent_agent`, `prompt`,
`prompt_hash`, `prompt_version`, `tool_name`, `input_tokens`, `output_tokens`, `total_tokens`,
`latency_ms`, `cost` (Decimal **string**), `currency`, `status`, `attribution_status`, `environment`,
`application_name`, `application_version`, `tenant_id`, `tags`, `correlation_id`, `metadata`, `raw`.

**Canonical order** for replay/analytics: ascending `timestamp`, then `event_id` (`sortEvents`).

---

## Derived view-models (computed, never persisted)

### RuntimeActivity
The live "what is active now" projection (FR-002/FR-004).
- `windowMinutes: number` — active window (default 5, from settings).
- `now: ISOstring` — evaluation time (max event timestamp in JSONL/live mode).
- `runningWorkflows: ActiveEntity[]` — workflows with an event in `[now − window, now]`.
- `activeAgents: ActiveEntity[]`, `activeSessions: ActiveEntity[]`, `currentModels: ActiveEntity[]`.
- `costSummary: { costByCurrency: Record<string,string>, totalTokens: number, callCount: number }`
  — taken from `lib/analytics/overview` over the in-window (or full) event set; reconciles exactly.
- `liveAvailable: boolean` — true only for the JSONL source; false ⇒ snapshot-only (DB sources).

**ActiveEntity**: `{ kind: 'workflow'|'agent'|'session'|'model', key: string, lastActivity:
ISOstring, callCount: number, cost: string, status: 'active'|'idle' }`. Derivation: pure function
`deriveActive(events, now, windowMinutes)`.

### ReplaySession (transient, client-only)
Deterministic projection of a selected event range (FR-008/009/010).
- `selection: { type: 'session'|'workflow', id: string }`
- `events: ObservationEvent[]` — the selection, **sorted by (timestamp, event_id)**.
- `position: number` — current index (−1 = start).
- `playing: boolean`, `speed: number` (e.g., 0.5×–8×).
- Derived getters: `current = events[position]`; `runningTotals = analytics(events.slice(0,
  position+1))` (via `lib/analytics`, so totals reconcile); `timeline = events.map(toTimelineNode)`.
- **Invariant**: same `selection` ⇒ identical `events` order and identical end totals (SC-002).

### TimelineNode
A row on the replay/runtime timeline: `{ event_id, t: ISOstring, lane:
'workflow'|'agent'|'prompt'|'tool'|'model'|'response', label, cost, tokens, latency_ms, status }`.
`lane` is derived from which identifiers/`tool_name` the event carries.

### GraphModel (per Explorer view)
`{ view: 'workflow'|'agent'|'prompt'|'session'|'model', nodes: GraphNode[], edges: GraphEdge[] }`.
- **GraphNode**: `{ id, kind, label, metrics: { callCount, cost, tokens, avgLatencyMs },
  collapsed: boolean }`.
- **GraphEdge**: `{ id, source, target, metric: { count, cost, avgLatencyMs }, relation }`.
- Built by pure `buildXGraph(events)` functions: nodes = distinct entities of the view's kind; edges
  = relationships derived from shared identifiers (e.g., `parent_agent`→`agent`,
  `workflow_id`→`agent`→`prompt`→`tool`→`model`). Edge metrics aggregate the events on that relation.

### AnalyticsView (per dimension tab)
A thin adapter binding an existing `lib/analytics` result to a chart spec. No new aggregation — e.g.,
Cost tab → `computeOverview`/breakdowns; Prompt tab → `computePromptLeaderboard`; Model tab →
`computeModelAnalytics`; etc. Each carries `{ dimension, chartType, series, unattributed }` where
`series` is a presentation transform of the analytics output. **Totals must equal the analytics
result** (reconciliation gate).

### SearchResult (command palette, FR-012)
`{ kind: 'workflow'|'session'|'agent'|'prompt'|'model'|'provider'|'event', id, label, sublabel,
href }`. Produced by `lib/analytics/search` (reused) over the loaded events; ranked, capped, < 500 ms.

### InspectorTarget
What the universal ObservationEvent Inspector shows (FR-017): an `ObservationEvent` plus its
`replayPosition?: number` (when opened from Replay) and `entityContext?: { kind, key }`.

---

## Client UI state (Zustand stores — UI state, not records)

| Store | Holds | Persisted? |
|-------|-------|-----------|
| **runtimeStore** | live event buffer (bounded ring), connection state, `RuntimeActivity` | no |
| **replayStore** | `ReplaySession` (selection, position, playing, speed) | no |
| **selectionStore** | active/pinned workflow & session, current `InspectorTarget`, breadcrumb | pinned items → localStorage |
| **graphStore** | current view, viewport, collapsed-node set, selected node/edge | no |
| **searchStore** | palette open state, query, results, recent searches | recents → localStorage |
| **alertStore** | alert list + lifecycle (ack/resolve) — **derived from `lib/alert-state`, never mutates events** | lifecycle via existing mechanism |
| **recommendationStore** | recommendations list + dismiss state (consumed from analytics) | dismiss → localStorage |
| **settingsStore** | theme (dark/light/system), `activeWindowMinutes`, source info, density | localStorage |

**Rule**: stores contain derived projections and UI state only. No store computes an authoritative
cost/token total independently of `lib/analytics`.

---

## State transitions

### Live connection (runtimeStore)
`idle → connecting → connected → (reconnecting ⇄ connected) → idle`. On `event: reset` (log
rotation) → flush buffer, refetch snapshot, resume. De-dupe by event cursor across reconnects.

### Replay (replayStore)
`empty → loaded(position=-1) → playing ⇄ paused`; Step/Prev/Next/Jump mutate `position` within
`[-1, events.length-1]`; changing `speed` never changes order/totals.

### Alert lifecycle (alertStore)
`active → acknowledged → resolved`, managed via the existing `lib/alert-state` (deterministic ids,
data-derived timestamps); **no `ObservationEvent` is mutated** (FR-014).

---

## Validation rules (UI-enforced, derived from spec)

- Every displayed total/breakdown **equals** the corresponding `lib/analytics` output for the same
  filter (FR-007, SC-010/011) — asserted by reconciliation tests.
- Unpriced events: counted in tokens, `cost` contributes 0, surfaced as `priced=false` (FR-019).
- Unattributed events: placed in an explicit `unattributed` bucket, never dropped, never double-counted.
- Malformed/legacy lines: skipped with a visible count (matches platform tolerance).
- Replay determinism: `events` always sorted by `(timestamp, event_id)`; identical re-runs (SC-002).
- Live target (<500 ms) applies to the JSONL/SSE path only; DB snapshot mode sets `liveAvailable=false`.
