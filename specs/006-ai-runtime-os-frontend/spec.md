# Feature Specification: AI Runtime OS Frontend

**Feature Branch**: `006-ai-runtime-os-frontend`

**Created**: 2026-06-29

**Status**: Draft

**Priority**: P0

**Input**: User description: "Transform the current AI Observability dashboard into an AI Runtime Operating System — a Runtime-first, everything-connected interactive interface (Runtime / Analytics / Replay / Explorer / Settings workspaces) where every view is derived from immutable ObservationEvents, with live monitoring, deterministic replay, graph exploration, global search, and a persistent context panel."

## Overview

This feature reorganizes the platform's **frontend** from eight isolated analytics pages into five
purpose-built **workspaces** (Runtime, Analytics, Replay, Explorer, Settings) unified by a global
command palette, a persistent context panel, and a universal ObservationEvent inspector. The
interface becomes Runtime-first: users move *through the runtime* (workflow → agent → prompt → tool
→ model → ObservationEvent) instead of across disconnected pages.

The frontend is **purely a visualization layer**. It owns no business logic and computes no
authoritative number it cannot reproduce from the immutable ObservationEvent stream. The platform's
analytics layer remains the single source of truth; every metric this UI shows MUST reconcile
exactly with it.

## Clarifications

### Session 2026-06-29

- Q: Which live push transport should the frontend own? → A: **Server-Sent Events (SSE)** — frontend
  server tails the source and streams server→client; native auto-reconnect; no custom socket server.
- Q: What is the live-feed + replay data origin across JSONL/DuckDB/Postgres? → A: **JSONL tail; DB =
  snapshot** — live SSE + replay read the append-only JSONL log via file-watch; when EVENT_SOURCE is
  DuckDB/Postgres the UI reads a static snapshot with **no live feed** in v1.
- Q: What rolling-window length defines "active/running" (FR-004)? → A: **5 minutes** (default,
  configurable in Settings).
- Q: What ordering key makes replay deterministic when timestamps tie? → A: **timestamp ascending,
  then event_id** — identical to the platform's canonical `sortEvents`, so replay order == analytics
  order.
- Q: Should the new UI surface data export? → A: **Reuse the existing export** — current filtered
  events/analytics as CSV/JSON, as a secondary action in the Analytics Workspace.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Runtime Monitoring (Priority: P0)

As an **AI Engineer**, I want to observe running workflows, active agents, sessions, model calls,
and accruing cost on a single live surface, so that I understand current execution without manually
refreshing the page.

**Why this priority**: The Runtime Workspace is the headline shift from "admin dashboard" to
"runtime OS." It is the first thing every persona sees and the anchor all other workspaces link
back to. Without it, the feature is just a re-skin.

**Independent Test**: Open the Runtime Workspace while events are being appended to the source log;
confirm the live feed, running-workflow list, active-agent/session lists, current-model list, and
cost summary all update on their own (no manual refresh) within the live-update target, and that
each live item is clickable into its detail/inspector.

**Acceptance Scenarios**:

1. **Given** new ObservationEvents are appended to the source, **When** the Runtime Workspace is
   open, **Then** the live event feed shows the new events automatically without a page refresh.
2. **Given** a workflow has events within the active rolling window, **When** I view Running
   Workflows, **Then** it appears as "running/active" with its current cost and latest activity.
3. **Given** the live stream is connected, **When** I look at the Cost Summary, **Then** it reflects
   the running total and matches the platform's reconciled cost for the same event set.
4. **Given** the live stream connection drops, **When** connectivity is lost, **Then** the UI shows a
   clear "disconnected / reconnecting" state and resumes updating once reconnected, with no
   duplicated or missed events.
5. **Given** the source has no recent events, **When** I open the Runtime Workspace, **Then** it
   shows an honest empty/idle state rather than implying activity.

---

### User Story 2 - Interactive Analytics (Priority: P0)

As an **Operator**, I want visual, interactive analytics (treemap, heatmap, sunburst, area/bar,
sankey, timeline) with cross-filtering, so that I can identify cost/latency/usage trends faster than
reading tables.

**Why this priority**: Analytics is the platform's existing core value; rebuilding it inside the
workspace model (with interactive visualizations replacing static tables) is required for the new UI
to fully replace the old pages. Tied P0 with Runtime because the old analytics pages are being
retired and their value MUST be preserved.

**Independent Test**: In the Analytics Workspace, switch across the dimension tabs (Overview, Cost,
Prompt, Agent, Workflow, Session, Model, Provider); confirm each renders the appropriate
interactive chart, supports filtering by date range and entity, and that every displayed
total/breakdown reconciles exactly with the platform's authoritative analytics for the same filter.

**Acceptance Scenarios**:

1. **Given** the Analytics Workspace, **When** I select any dimension tab, **Then** the corresponding
   interactive visualization renders and its totals reconcile exactly (zero mismatch) with the
   platform analytics.
2. **Given** a chart, **When** I click or brush a segment (e.g., a treemap cell or timeline range),
   **Then** the view filters to that selection and other charts/panels update to the same context.
3. **Given** any analytics view, **When** I drill into an element, **Then** I can reach the
   underlying entity detail and ultimately its ObservationEvents in ≤ 3 clicks.
4. **Given** unpriced calls in the data, **When** cost analytics render, **Then** those calls are
   counted in tokens but contribute zero cost, surfaced honestly (not hidden, not guessed).

---

### User Story 3 - Deterministic Replay (Priority: P0)

As a **Developer**, I want to replay an AI execution event-by-event with full transport controls,
so that I can debug exactly what happened, in order, down to each ObservationEvent.

**Why this priority**: Replay is the signature debugging capability of a "runtime OS" and a primary
draw for the developer persona. It is the concrete embodiment of "everything replayable" and
directly exercises the immutability guarantee.

**Independent Test**: Load a session/workflow into the Replay Workspace; use Play/Pause/Step/
Previous/Next/Speed/Jump to move through its events; confirm the timeline and the ObservationEvent
inspector stay in sync, and that replaying the same selection twice yields an identical sequence and
identical end-state totals (100% fidelity).

**Acceptance Scenarios**:

1. **Given** a selected session or workflow, **When** I press Play, **Then** events advance in
   chronological order along the timeline (workflow → agent → prompt → tool → model → response) and
   the inspector updates to the current event.
2. **Given** replay is running, **When** I Pause/Step/Previous/Next, **Then** the position moves
   deterministically by exactly one event and the inspector reflects that event's raw JSON, tokens,
   cost, latency, and prompt hash.
3. **Given** any replay position, **When** I Jump to a specific event, **Then** the timeline,
   inspector, and any derived running totals are consistent with replaying up to that point.
4. **Given** the same selection, **When** I replay it twice, **Then** the event order and the
   accumulated totals are identical both times (deterministic).
5. **Given** I change Speed, **When** replay plays, **Then** the cadence changes but the event order
   and resulting totals do not.

---

### User Story 4 - Graph Explorer (Priority: P1)

As an **AI Engineer**, I want to visualize agent/workflow/prompt/session/model relationships as an
interactive graph, so that I can understand structure and bottlenecks at a glance.

**Why this priority**: High value for comprehension and debugging, but it builds on the entity model
already exercised by Runtime, Analytics, and Replay. It can ship after the P0 core without blocking
the primary runtime/replay value.

**Independent Test**: Open the Explorer Workspace, choose a graph view (Workflow/Agent/Prompt/
Session/Model), and confirm zoom, pan, collapse/expand, in-graph search, node inspection, and
edge metrics all function, and that selecting a node carries its context into the inspector and
other workspaces.

**Acceptance Scenarios**:

1. **Given** a graph view, **When** it loads, **Then** nodes (entities) and edges (relationships
   derived from shared ObservationEvent identifiers) render and remain interactive.
2. **Given** the graph, **When** I zoom, pan, collapse, or expand nodes, **Then** the view responds
   smoothly within the interactivity target for the node count.
3. **Given** a node, **When** I open its inspector, **Then** I see its key metrics and a path to its
   ObservationEvents; **When** I read an edge, **Then** its metric (e.g., count/cost/latency) is shown.
4. **Given** a selected graph node, **When** I jump to Replay or Analytics, **Then** that entity's
   context is preserved.

---

### User Story 5 - Context Navigation (Priority: P0)

As a **User**, I want every entity interconnected so that I never lose context while moving
workflow → agent → prompt → tool → model → ObservationEvent.

**Why this priority**: "Everything connected" is the defining principle that makes the five
workspaces feel like one OS rather than five tools. The three-click guarantee is a primary success
metric and must hold across the whole interface.

**Independent Test**: Starting from any entity in any workspace, navigate the full chain
(workflow → agent → prompt → tool → model → ObservationEvent) and confirm each hop is reachable, the
active selection persists across workspace switches, and no destination is more than three clicks away.

**Acceptance Scenarios**:

1. **Given** any entity anywhere in the UI, **When** I click it, **Then** I navigate to its detail
   with full context (it is a link, never a dead end).
2. **Given** a current selection, **When** I switch workspaces, **Then** the selection/context is
   preserved (e.g., a workflow stays pinned/active across Runtime, Analytics, Replay, Explorer).
3. **Given** any starting entity, **When** I navigate to any related entity or its ObservationEvents,
   **Then** I reach it in no more than three clicks.

---

### User Story 6 - Persistent Context Panel (Priority: P1)

As an **Operator**, I want recommendations, alerts, notifications, and pinned workflow/session always
visible in a persistent panel, so that I never miss important runtime information while working.

**Why this priority**: Keeps the platform's existing recommendations/alerts value in view during the
new navigation model. Important but layered on top of the core workspaces, so P1.

**Independent Test**: With the context panel open, trigger/observe recommendations and alerts and pin
a workflow and a session; confirm they remain visible across all workspaces and that acting on a
panel item (open/acknowledge/resolve/navigate) behaves consistently without losing the user's place.

**Acceptance Scenarios**:

1. **Given** any workspace, **When** I view the right context panel, **Then** current recommendations,
   alerts, and notifications are visible.
2. **Given** I pin a workflow or session, **When** I move between workspaces, **Then** the pinned
   items remain in the panel and are one click from their detail.
3. **Given** an alert in the panel, **When** I acknowledge or resolve it, **Then** its state updates
   without mutating any ObservationEvent and the change is reflected consistently.

---

### Edge Cases

- **Empty / cold start**: No events in the source — Runtime shows idle, Analytics show empty states,
  Replay has nothing to play, Explorer shows an empty graph. All honest, none error.
- **Stream interruption**: Live connection drops mid-session — UI signals disconnected, auto-reconnects,
  and resumes without duplicating or skipping events.
- **Large volume**: Source approaches the supported event ceiling — workspaces remain responsive within
  the stated load/interaction targets (virtualized feeds/tables, bounded graph rendering).
- **Unattributed events**: Events missing prompt/agent/workflow/session identifiers — surfaced in an
  explicit "unattributed" bucket, never silently dropped and never double-counted.
- **Malformed / legacy records**: Pre-canonical or unparseable lines — skipped honestly with a visible
  count, consistent with the platform's existing tolerance.
- **Unpriced models**: Counted in tokens, zero cost, clearly marked — never shown a guessed dollar value.
- **Replay determinism under concurrency**: Interleaved events from concurrent agents replay in a
  stable, repeatable order.
- **Graph at scale**: Node/edge counts beyond the interactive target degrade gracefully (e.g.,
  clustering/collapsing) rather than freezing.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The interface MUST present exactly five workspaces — Runtime, Analytics, Replay,
  Explorer, Settings — as the primary navigation, replacing the previous eight-page navigation.
- **FR-002**: The Runtime Workspace MUST display a live ObservationEvent feed plus running workflows,
  active sessions, active agents, current models, and a cost summary, updating automatically without
  a manual page refresh.
- **FR-003**: The system MUST deliver live updates to the Runtime Workspace via **Server-Sent Events
  (SSE)** — the frontend server tails the append-only source and streams new events server→client —
  and MUST visibly indicate connection state (connected / reconnecting / idle), relying on SSE
  auto-reconnect for recovery.
- **FR-003a**: The live feed and replay MUST read from the **append-only JSONL event log** (the
  active `USAGE_LOG_PATH`) via file-watch tail. When the platform's event source is **DuckDB or
  Postgres**, the UI MUST read a **static snapshot** and MUST NOT present a live feed in v1 (the
  Runtime Workspace shows a clear "live unavailable for this source" state instead of implying activity).
- **FR-004**: The system MUST derive "active/running" status from ObservationEvents within a rolling
  time window of **5 minutes by default (configurable in Settings)**; it MUST NOT invent runtime
  state not present in the event stream.
- **FR-005**: The Analytics Workspace MUST provide dimension tabs (Overview, Cost, Prompt, Agent,
  Workflow, Session, Model, Provider) rendered as interactive visualizations (treemap, heatmap,
  sunburst, area, bar, sankey, timeline), using tables only where a table is the clearest form.
- **FR-006**: Analytics views MUST support interactive filtering (date range, entity selection,
  click/brush cross-filtering) with all visible views reflecting the same active filter context.
- **FR-007**: Every analytics number the UI displays MUST reconcile exactly (zero mismatch) with the
  platform's authoritative analytics for the same data and filter; the frontend MUST NOT introduce an
  independent or divergent aggregation of record.
- **FR-008**: The Replay Workspace MUST replay immutable ObservationEvents with Play, Pause, Step,
  Previous, Next, Speed, and Jump-to-event controls, plus a timeline and an event inspector.
- **FR-009**: Replay MUST be deterministic — the same selection replayed repeatedly MUST yield an
  identical event order and identical accumulated totals (100% fidelity). The replay order MUST be
  **timestamp ascending, then event_id** (identical to the platform's canonical `sortEvents`), so
  replay order equals analytics order even when timestamps tie under concurrency.
- **FR-010**: The Replay timeline MUST present the execution chain (workflow → agent → prompt → tool →
  model → response), and the inspector MUST show each event's raw JSON, metadata, tokens, cost,
  latency, and prompt hash, plus its replay position.
- **FR-011**: The Explorer Workspace MUST provide interactive graph views (Workflow, Agent, Prompt,
  Session, Model) with zoom, pan, in-graph search, collapse/expand, node inspection, and edge metrics.
- **FR-012**: A global command palette MUST be available via a keyboard shortcut (Ctrl/Cmd+K) and MUST
  search across Workflow, Session, Agent, Prompt, Model, Provider, and ObservationEvent.
- **FR-013**: A persistent context panel MUST remain visible across all workspaces showing
  recommendations, alerts, notifications, and pinned workflow/session.
- **FR-014**: Acknowledging or resolving an alert (and any panel interaction) MUST NOT mutate any
  ObservationEvent; alert/recommendation lifecycle state MUST be derived/managed separately from the
  immutable events.
- **FR-015**: Every entity shown anywhere MUST be clickable and MUST link onward (no dead ends);
  navigation from any entity to any related entity or its ObservationEvents MUST take no more than
  three clicks.
- **FR-016**: The active selection/context (e.g., pinned workflow or session) MUST persist when the
  user switches between workspaces.
- **FR-017**: A universal ObservationEvent Inspector MUST be reachable from every entity and MUST
  display raw JSON, cost, tokens, duration, provider, model, metadata, and replay position.
- **FR-018**: The system MUST support prompt version comparison (compare metrics/output across
  versions of the same prompt).
- **FR-019**: The UI MUST surface data-honesty states consistently — unattributed events in an explicit
  bucket, unpriced calls at zero cost clearly marked, and skipped/malformed lines counted — matching
  the platform's existing reconciliation rules.
- **FR-020**: The interface MUST support keyboard-driven operation for primary actions (palette,
  workspace switching, replay transport).
- **FR-021**: The interface MUST support a dark mode and MUST remain fully responsive across desktop
  and tablet form factors.
- **FR-022**: The previous standalone pages (Overview, Prompts, Agents, Workflows, Sessions, Models,
  Recommendations, Alerts) MUST be removed as standalone destinations; their value MUST be fully
  re-expressed within the five workspaces (rebuilt views), and their analytical outputs MUST be
  re-validated to reconcile with the authoritative analytics (parity re-proven).
- **FR-023**: The Analytics Workspace MUST provide a data **export** secondary action that emits the
  current filtered events/analytics as CSV/JSON, reusing the platform's existing export capability
  (no new authoritative aggregation).

### Key Entities *(include if feature involves data)*

- **ObservationEvent**: The immutable atomic record and single source of truth — provider, model,
  request/session/conversation/workflow ids, agent/parent-agent, prompt + prompt hash/version,
  tool name, input/output/total tokens, latency, cost, currency, status, attribution status,
  timestamp, metadata. Every view derives from these; the UI never mutates them.
- **Workflow**: A traced multi-step execution, reconstructed from events sharing a workflow id;
  has cost, duration, success state, and a sequence/graph of agent and tool activity.
- **Agent**: An executing unit (with optional parent agent for hierarchy), with cost, latency, tool
  invocations, and child executions.
- **Prompt (and Prompt Version)**: An attributable prompt identity (by hash/version) with calls,
  tokens, cost, latency, and output/input ratio; versions are comparable.
- **Session**: A user-facing conversation timeline aggregating its workflows, agents, prompts, tools,
  and model responses in order.
- **Model / Provider**: Aggregations of usage, cost, latency, throughput, and error rate by model and
  by provider.
- **Recommendation**: A derived optimization suggestion (with estimated impact) consumed from the
  platform; has a lifecycle state managed outside the immutable events.
- **Alert**: A derived operational anomaly signal; has acknowledge/resolve lifecycle state managed
  outside the immutable events.
- **Runtime Activity**: The live, derived view of "what is active now" — entities with events in the
  recent rolling window; not a stored entity, purely a projection of the event stream.
- **Replay Session**: A transient client-side projection of a selected event range with a current
  position; deterministic, derived, never persisted back to the source.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From any entity, a user can reach any related entity or its ObservationEvents in **no
  more than three clicks**, verified across all entity types.
- **SC-002**: Replay fidelity is **100%** — replaying the same selection twice produces an identical
  event order and identical accumulated totals every time.
- **SC-003**: Live runtime updates appear to the user in **under 500 ms** from the event being
  appended to the JSONL source (via the SSE tail). This target applies to the JSONL live path; DuckDB/
  Postgres snapshot mode has no live-update target in v1.
- **SC-004**: Global search returns results in **under 500 ms** for the supported data volume.
- **SC-005**: Switching between workspaces completes in **under 200 ms** (perceived instant).
- **SC-006**: Initial workspace load completes in **under 2 seconds** on a representative dataset.
- **SC-007**: The interface remains usable and responsive with **100,000 ObservationEvents** loaded.
- **SC-008**: Graph views remain interactive (smooth zoom/pan/select) with **up to 5,000 nodes**.
- **SC-009**: Replay begins playing within **500 ms** of loading a selection.
- **SC-010**: **Zero reconciliation mismatch** — every total/breakdown shown by the UI equals the
  platform's authoritative analytics for the same data and filter.
- **SC-011**: **No duplicated frontend business logic** — the UI introduces no authoritative metric it
  cannot reproduce from ObservationEvents; analytics derive from the platform's engine of record.
- **SC-012**: Accessibility meets **WCAG AA**, and the UI supports dark mode and is fully responsive
  across desktop and tablet.
- **SC-013**: 90% of test users can complete a representative debugging task (find a workflow → replay
  it → inspect the costliest ObservationEvent) without assistance and without leaving the workspace model.

## Assumptions

- **Live-data mechanism (resolved — see Clarifications)**: Because backend, storage, Observation
  Protocol, and SDK changes are explicitly out of scope, "live/runtime" is sourced by the frontend's
  own server tailing the append-only **JSONL** log (`USAGE_LOG_PATH`) via file-watch and pushing new
  events to the browser over **SSE** — a channel owned entirely by the frontend app (no new platform
  service, protocol field, or storage schema). "Active/running" means entities with events inside a
  5-minute (configurable) rolling window. When the configured event source is DuckDB/Postgres, the UI
  reads a static snapshot with no live feed in v1.
- **Existing pages are fully rebuilt**: Per the chosen direction, the eight standalone pages are
  removed and their views are rebuilt fresh inside the five workspaces. The platform's analytics
  **engine of record** remains the reconciliation oracle: rebuilt views MUST re-prove byte-exact
  parity against it (zero mismatch); the frontend still owns no authoritative aggregation.
- **Source of truth unchanged**: ObservationEvents remain immutable; the frontend is read-only with
  respect to events. Recommendations/alerts lifecycle state continues to live outside the events.
- **Reused platform capabilities**: Existing analytics, recommendations, alerts, search, and replay
  logic in the platform layer are consumed by this UI; this feature does not redefine them.
- **Graph & charting**: An interactive node-graph capability (the spec names React Flow) and a charting
  capability are available to implement Explorer and Analytics; exact libraries are an implementation
  decision for planning.
- **Single-tenant, unauthenticated**: Authentication, multi-tenancy, billing, and collaboration are
  out of scope; the UI assumes a single trusted operator context.
- **Target platforms**: Desktop and tablet are supported; phone layout is not a v1 requirement.
- **Representative dataset**: Performance targets are evaluated against a representative dataset up to
  the 100,000-event ceiling, not unbounded history.

## Out of Scope

- Backend analytics changes, Observation Protocol changes, SDK modifications, storage implementation.
- Authentication, multi-tenancy, billing, plugin marketplace.
- Multi-window layout, AI copilot, real-time collaboration, custom dashboards (future roadmap phases).
- Phone (small-screen) layout.

## Dependencies

- The Observation Platform's authoritative analytics, recommendations, alerts, search, and replay
  capabilities (consumed, not modified).
- The immutable ObservationEvent stream / append-only event source as the data origin.
