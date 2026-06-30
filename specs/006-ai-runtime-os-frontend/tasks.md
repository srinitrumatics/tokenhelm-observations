---
description: "Task list for AI Runtime OS Frontend"
---

# Tasks: AI Runtime OS Frontend

**Input**: Design documents from `/specs/006-ai-runtime-os-frontend/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: INCLUDED — the spec/quickstart designate offline tests (reconciliation parity, replay
determinism, SSE tail framing, derivations) as the validation gate, and Constitution Principle IV
(Offline Verifiability) requires them. All tests run under Vitest with **no API key / no network**.

**Organization**: Tasks are grouped by user story (priority order from spec.md) for independent
implementation and testing. All paths are under `frontend/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1 Runtime · US2 Analytics · US3 Replay · US5 Context-Nav · US4 Explorer · US6 Context-Panel

## Reuse contract (do not modify)

`frontend/lib/analytics/*` and `frontend/lib/observation/*` are the **engine of record** and are
reused **unchanged**. No task edits them. Every UI number must reconcile to a `lib/analytics` output.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies and directory scaffolding for the new UI.

- [X] T001 Add dependencies to `frontend/package.json` and install: `@xyflow/react`, `@nivo/core`, `@nivo/sunburst`, `@nivo/heatmap`, `@nivo/sankey`, `zustand`, `@tanstack/react-virtual` (run `npm install` in `frontend/`).
- [X] T002 [P] Scaffold component dirs `frontend/components/{shell,runtime,analytics,replay,explorer,inspector}/` and lib dirs `frontend/lib/{stores,live,runtime,graph}/` (add `.gitkeep` or index barrels).
- [X] T003 [P] Enable Tailwind class-based dark mode in `frontend/tailwind.config.*` (`darkMode: "class"`) and add theme tokens/CSS variables in `frontend/app/globals.css`.
- [X] T004 [P] Add a Vitest test helper `frontend/lib/__tests__/stubs/temp-log.ts` (create/append/truncate a temp JSONL file) and a 5k-node graph fixture generator `frontend/lib/__tests__/fixtures/large-graph.ts` for later phases.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: AppShell, routing, cross-cutting stores, and the shared inspector that every workspace depends on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T005 Implement `settingsStore` (theme, `activeWindowMinutes` default 5, density) with localStorage persistence in `frontend/lib/stores/settings.ts`.
- [X] T006 [P] Implement `selectionStore` (active/pinned workflow+session, `inspector` target, breadcrumb) with pinned-id persistence in `frontend/lib/stores/selection.ts` per `contracts/stores.md`.
- [X] T007 Build `AppShell` in `frontend/app/layout.tsx` + `frontend/components/shell/{Sidebar,TopBar,ContextPanelSlot}.tsx`: five-workspace sidebar (Runtime/Analytics/Replay/Explorer/Settings), top bar (theme toggle, palette trigger), and a persistent right context-panel slot.
- [X] T008 [P] Create workspace route stubs: `frontend/app/runtime/page.tsx`, `app/analytics/page.tsx`, `app/replay/page.tsx`, `app/explorer/page.tsx`, `app/settings/page.tsx`, and repoint `app/page.tsx` to render the Runtime workspace (default route).
- [X] T009 [P] Implement the shared `ObservationEventInspector` (raw JSON, cost, tokens, duration, provider, model, metadata, replay position) in `frontend/components/inspector/ObservationEventInspector.tsx`, driven by `selectionStore.inspector`.
- [X] T010 [P] Add href/route builders for every entity kind (workflow/agent/prompt/session/model/event) in `frontend/lib/nav.ts` (single source of deep-link URLs; enforces "everything clickable").
- [X] T011 [P] Implement `settings` page UI (theme, active-window minutes, current event-source + `liveAvailable` info) in `frontend/app/settings/page.tsx`.

**Checkpoint**: Shell renders with five workspaces, theme + selection persist, inspector mounts — stories can begin.

---

## Phase 3: User Story 1 - Runtime Monitoring (Priority: P0) 🎯 MVP

**Goal**: A live Runtime workspace showing the SSE event feed, running workflows, active agents/sessions, current models, and a reconciled cost summary — updating with no manual refresh.

**Independent Test**: Append events to the JSONL log; the feed and active lists update < 500 ms without refresh, cost summary equals `/api/runtime` `costSummary`; switching to a DB source shows the snapshot/"live unavailable" state.

### Tests for User Story 1 ⚠️ (write first, ensure they fail)

- [X] T012 [P] [US1] SSE tail test in `frontend/lib/__tests__/live-tail.test.ts`: append lines to a temp JSONL → assert exactly the new events are framed; truncation emits `reset`; resume de-dupes by cursor (uses T004 helper, offline).
- [X] T013 [P] [US1] `deriveActive` test in `frontend/lib/__tests__/derive-active.test.ts`: with fixed `now` + 5-min window, only in-window entities are `active`; boundary cases included.
- [X] T014 [P] [US1] Runtime reconciliation test in `frontend/lib/__tests__/runtime-reconcile.test.ts`: `/api/runtime` `costSummary` equals `computeSummary(events)` for the same set (zero mismatch).

### Implementation for User Story 1

- [X] T015 [US1] Implement incremental server tail `frontend/lib/live/tail.ts`: byte-offset tracking, `fs.watch` change handling, partial-line buffering, truncation/rotation detection.
- [X] T016 [US1] Implement SSE route `frontend/app/api/stream/route.ts` (`runtime="nodejs"`) emitting `event`/`reset`/keepalive frames per `contracts/sse-events.md`; returns `409 {liveAvailable:false}` for non-JSONL sources.
- [X] T017 [US1] Implement `frontend/lib/runtime/deriveActive.ts` (pure projection of events → `RuntimeActivity` using `activeWindowMinutes`).
- [X] T018 [US1] Implement snapshot route `frontend/app/api/runtime/route.ts` returning `{activity, costSummary, meta}` (costSummary from `lib/analytics/overview`); sets `liveAvailable` by source.
- [X] T019 [US1] Implement `runtimeStore` (bounded ring buffer, connection status, activity) in `frontend/lib/stores/runtime.ts`.
- [X] T020 [US1] Implement client hook `frontend/lib/live/useLiveEvents.ts`: open `EventSource('/api/stream')`, ingest frames, handle `reset` (refetch `/api/runtime`), surface connecting/connected/reconnecting/idle.
- [X] T021 [P] [US1] Build `frontend/components/runtime/LiveEventFeed.tsx` (virtualized via `@tanstack/react-virtual`, each row clickable → inspector).
- [X] T022 [P] [US1] Build `frontend/components/runtime/{RunningWorkflows,ActiveAgents,ActiveSessions,CurrentModels,CostSummary,RuntimeHeader}.tsx` (RuntimeHeader shows connection state; each list item links via `lib/nav`).
- [X] T023 [US1] Assemble `frontend/app/runtime/page.tsx`: wire `useLiveEvents` + `runtimeStore` to the components; render the "live unavailable / snapshot" state when `liveAvailable=false`; idle/empty state when no recent events.

**Checkpoint**: Runtime workspace is live, reconciled, and degrades correctly for DB sources — MVP demoable.

---

## Phase 4: User Story 2 - Interactive Analytics (Priority: P0)

**Goal**: Analytics workspace with dimension tabs rendered as interactive charts (treemap/heatmap/sunburst/sankey/area/bar/timeline), cross-filtering, and export — every total reconciling with `lib/analytics`.

**Independent Test**: Cycle all tabs; each renders its chart and its totals equal the matching `/api/*` analytics; brushing cross-filters; Export downloads CSV/JSON of the filtered view.

### Tests for User Story 2 ⚠️

- [X] T024 [P] [US2] Parity test `frontend/lib/__tests__/analytics-views-reconcile.test.ts`: each `AnalyticsView` adapter's totals equal the source `lib/analytics` result (overview/cost/prompt/agent/workflow/session/model/provider), feeding the five identities in `lib/__tests__/reconcile.ts`.
- [X] T025 [P] [US2] Export test `frontend/lib/__tests__/analytics-export.test.ts`: export of a filtered set matches `lib/analytics/export` output (CSV/JSON), unpriced=0-cost preserved.

### Implementation for User Story 2

- [X] T026 [P] [US2] Chart wrappers (presentation only): `frontend/components/analytics/{TreemapChart,AreaChart,BarChart,TimelineChart}.tsx` (recharts).
- [X] T027 [P] [US2] Chart wrappers `frontend/components/analytics/{SunburstChart,HeatmapChart,SankeyChart}.tsx` (`@nivo/*`), dark-mode themed, lazy-loaded.
- [X] T028 [US2] Implement `AnalyticsView` adapters in `frontend/lib/analytics-view/` binding each `lib/analytics` result → a chart spec (no new aggregation); one module per dimension.
- [X] T029 [US2] Implement a shared filter context (date range + entity + brush selection) in `frontend/lib/stores/analytics-filter.ts`; all charts subscribe to one active filter.
- [X] T030 [US2] Build the tabbed Analytics workspace `frontend/app/analytics/page.tsx` + `frontend/components/analytics/AnalyticsTabs.tsx` (Overview/Cost/Prompt/Agent/Workflow/Session/Model/Provider); click/brush cross-filters other views; every element drill-through links via `lib/nav` (≤3 clicks to events).
- [X] T031 [US2] Add the Export secondary action (current filtered view → CSV/JSON via `/api/export`) in `frontend/components/analytics/ExportButton.tsx`.

**Checkpoint**: Analytics fully rebuilt inside the workspace, reconciliation-green, export working.

---

## Phase 5: User Story 3 - Deterministic Replay (Priority: P0)

**Goal**: Replay workspace replaying a session/workflow event-by-event with full transport, synced timeline + inspector, 100% deterministic.

**Independent Test**: Load a selection; Play/Pause/Step/Prev/Next/Speed/Jump move deterministically; replaying twice yields identical order + end totals; speed never changes order.

### Tests for User Story 3 ⚠️

- [X] T032 [P] [US3] Determinism test `frontend/lib/__tests__/replay-determinism.test.ts`: load a selection twice → identical event order (sorted by timestamp,event_id) and identical end totals (SC-002).
- [X] T033 [P] [US3] Running-totals reconcile test `frontend/lib/__tests__/replay-reconcile.test.ts`: totals at the final position equal `lib/analytics` over the full selection.

### Implementation for User Story 3

- [X] T034 [US3] Implement `replayStore` (selection, events sorted via `lib/observation/sortEvents`, position, playing, speed; selectors current/runningTotals/timeline) in `frontend/lib/stores/replay.ts`.
- [X] T035 [P] [US3] Build `frontend/components/replay/TransportControls.tsx` (Play/Pause/Step/Previous/Next/Speed/Jump) bound to `replayStore`.
- [X] T036 [P] [US3] Build `frontend/components/replay/Timeline.tsx` with lanes workflow→agent→prompt→tool→model→response (lane derived per event); current position marker.
- [X] T037 [US3] Implement selection loading (from a session or workflow id) in `frontend/lib/stores/replay.ts` `load()` (reads `/api/sessions` or `/api/workflows`); wire `current` event → shared inspector.
- [X] T038 [US3] Assemble `frontend/app/replay/page.tsx`: selection picker + transport + timeline + inspector, with deep-link entry from any entity.

**Checkpoint**: Replay is deterministic, reconciled, and reachable from entities.

---

## Phase 6: User Story 5 - Context Navigation & Command Palette (Priority: P0)

**Goal**: Everything clickable and connected; selection persists across workspaces; global Ctrl/Cmd+K palette; any entity → related entity/events in ≤ 3 clicks.

**Independent Test**: From any entity, traverse workflow→agent→prompt→tool→model→event; selection persists across workspace switches; palette finds and navigates to any entity; max three clicks.

### Tests for User Story 5 ⚠️

- [X] T039 [P] [US5] Navigation/href test `frontend/lib/__tests__/nav.test.ts`: `lib/nav` builds valid deep links for every entity kind; a representative traversal reaches events in ≤ 3 hops.
- [X] T040 [P] [US5] Search test `frontend/lib/__tests__/palette-search.test.ts`: `searchStore.run()` over a fixture returns ranked results across all kinds (reuses `lib/analytics/search`), capped/ordered.

### Implementation for User Story 5

- [X] T041 [US5] Implement `searchStore` (open/query/results/recents) calling `/api/search` in `frontend/lib/stores/search.ts`.
- [X] T042 [US5] Build `frontend/components/shell/CommandPalette.tsx` (Ctrl/Cmd+K, keyboard nav, result → navigate via `lib/nav`).
- [X] T043 [US5] Wire `selectionStore` into AppShell so active/pinned context persists across workspace switches (FR-016); add `frontend/components/shell/Breadcrumb.tsx`.
- [X] T044 [US5] Audit all workspace components to render entities through `lib/nav` links and open the shared inspector (no dead ends); add an "open in Replay/Analytics/Explorer" context action that carries selection.

**Checkpoint**: The five workspaces feel like one connected OS; palette + 3-click guarantee hold.

---

## Phase 7: User Story 4 - Graph Explorer (Priority: P1)

**Goal**: Explorer workspace with interactive Workflow/Agent/Prompt/Session/Model graphs (zoom/pan/collapse/expand/in-graph search, node + edge metrics), interactive to 5,000 nodes.

**Independent Test**: Open each graph view; zoom/pan/collapse/expand/search work; node inspector shows metrics + path to events; edges show metrics; the 5k-node fixture stays interactive.

### Tests for User Story 4 ⚠️

- [X] T045 [P] [US4] Graph-builder test `frontend/lib/__tests__/graph-build.test.ts`: `buildWorkflowGraph`/agent/prompt/session/model produce correct nodes, edges, and aggregated edge metrics from a fixture.

### Implementation for User Story 4

- [X] T046 [P] [US4] Implement graph builders `frontend/lib/graph/{buildWorkflowGraph,buildAgentGraph,buildPromptGraph,buildSessionGraph,buildModelGraph}.ts` (pure: events → nodes+edges+metrics).
- [X] T047 [P] [US4] Implement `graphStore` (view, viewport, collapsed set, selection) in `frontend/lib/stores/graph.ts`.
- [X] T048 [US4] Build `frontend/components/explorer/GraphCanvas.tsx` (React Flow: `onlyRenderVisibleElements`, memoized custom nodes, cached layout, default clustering/collapse for scale).
- [X] T049 [P] [US4] Build `frontend/components/explorer/{NodeInspector,EdgeMetric,GraphSearch,ViewSwitcher}.tsx`.
- [X] T050 [US4] Assemble `frontend/app/explorer/page.tsx`: view switcher + canvas + inspector; node→events deep link; selecting a node carries context to other workspaces.

**Checkpoint**: Explorer interactive at target scale and connected to the rest.

---

## Phase 8: User Story 6 - Persistent Context Panel (Priority: P1)

**Goal**: Always-visible right panel with recommendations, alerts, notifications, and pinned workflow/session; alert/rec lifecycle never mutates events.

**Independent Test**: Panel visible across all workspaces; pin a workflow+session and confirm persistence; acknowledge/resolve an alert and confirm no ObservationEvent changes (reconciliation unchanged).

### Tests for User Story 6 ⚠️

- [X] T051 [P] [US6] Lifecycle-immutability test `frontend/lib/__tests__/alert-immutability.test.ts`: acknowledge/resolve via `lib/alert-state` leaves the event stream and all reconciled totals unchanged (FR-014).

### Implementation for User Story 6

- [X] T052 [P] [US6] Implement `alertStore` (list + ack/resolve via existing `lib/alert-state`) in `frontend/lib/stores/alert.ts` and `recommendationStore` (list + dismiss, persisted) in `frontend/lib/stores/recommendation.ts`.
- [X] T053 [P] [US6] Build `frontend/components/shell/{ContextPanel,NotificationCenter}.tsx` (recommendations, alerts, notifications, pinned items).
- [X] T054 [US6] Mount the ContextPanel persistently in `AppShell` (visible across all five workspaces) and wire pin actions to `selectionStore`; alert ack/resolve call `/api/alerts/[id]/...`.

**Checkpoint**: Operational context is always in view; lifecycle state isolated from events.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Removal of the old UI, accessibility/performance hardening, docs, and full validation.

- [X] T055 Remove the old standalone page routes `frontend/app/{prompts,agents,workflows,sessions,models,recommendations,alerts}/` (and their `[param]` subroutes); add redirects from old paths into the corresponding workspace (FR-022). Keep `app/api/*` routes (reused).
- [X] T056 [P] Accessibility pass (WCAG AA): keyboard operability for palette/workspace-switch/replay transport, focus rings, ARIA roles on feed/timeline/graph, and accessible text summaries/tables paired with visual-only charts.
- [X] T057 [P] Performance pass: lazy-load nivo charts, memoize analytics/runtime selectors keyed by events+filter, verify list virtualization; spot-check SC targets (switch <200ms, load <2s, live <500ms, search <500ms, replay start <500ms) on a representative log; add a Web Worker fallback for any derivation exceeding frame budget at 100k events.
- [X] T058 [P] Responsive pass for desktop + tablet breakpoints across all five workspaces.
- [X] T059 [P] Update `frontend/README.md` (and the repo README architecture note if needed) to document the five-workspace Runtime OS and the SSE live model.
- [X] T060 Run the full offline gate: `npm test`, `npm run typecheck`, `npm run build`, `npm run lint` — all green; then execute the manual scenarios in `quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies — start immediately.
- **Foundational (Phase 2)**: depends on Setup — **BLOCKS all user stories**.
- **User Stories (Phases 3–8)**: all depend on Foundational. P0 order: US1 → US2 → US3 → US5. P1: US4, US6 (after foundational; independent of each other).
- **US5 (Context Navigation)**: integrative — best done after US1–US3 exist to link between them (palette/search itself is independent).
- **US6 (Context Panel)**: independent of US1–US5 except it mounts in the shell (Foundational).
- **Polish (Phase 9)**: after the desired stories; T055 (remove old pages) should run only after US2 analytics views exist.

### Within Each User Story

- Tests (the `⚠️` tasks) are written first and must FAIL before implementation.
- Stores/derivations before components; components before page assembly.
- Reconciliation/determinism tests must pass before a story is "done".

### Parallel Opportunities

- Setup: T002, T003, T004 in parallel.
- Foundational: T006, T009, T010, T011 in parallel (after T005/T007 scaffolding).
- US1: tests T012–T014 in parallel; components T021/T022 in parallel after stores/hooks.
- US2: chart wrappers T026 & T027 in parallel; tests T024/T025 in parallel.
- US4: builders T046 & store T047 in parallel; inspector components T049 in parallel.
- Across teams: once Foundational is done, US1/US2/US3 (P0) and US4/US6 (P1) can be staffed in parallel; US5 lands after US1–US3.

---

## Parallel Example: User Story 1

```bash
# Tests first (parallel):
Task: "SSE tail test in frontend/lib/__tests__/live-tail.test.ts"
Task: "deriveActive test in frontend/lib/__tests__/derive-active.test.ts"
Task: "Runtime reconciliation test in frontend/lib/__tests__/runtime-reconcile.test.ts"

# Then runtime UI components (parallel, after stores/hooks):
Task: "LiveEventFeed in frontend/components/runtime/LiveEventFeed.tsx"
Task: "RunningWorkflows/ActiveAgents/ActiveSessions/CurrentModels/CostSummary/RuntimeHeader"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 Setup → 2. Phase 2 Foundational → 3. Phase 3 US1 (Runtime + SSE).
4. **STOP and VALIDATE**: live feed updates without refresh, cost reconciles, DB-snapshot fallback works.
5. Demo the Runtime workspace.

### Incremental Delivery

- Foundational ready → **US1 (MVP)** → **US2** (reconciliation-critical analytics rebuild) → **US3**
  (replay) → **US5** (connect everything + palette) → **US4** (graph) → **US6** (context panel) →
  Polish (remove old pages, a11y/perf, validate). Each story is independently testable; reconciliation
  stays green throughout because `lib/analytics` is never modified.

---

## Notes

- [P] = different files, no incomplete-task dependency. [US#] maps each task to its story.
- `lib/analytics` + `lib/observation` are **never edited** — they are the reconciliation oracle.
- Every story's reconciliation/determinism test must pass before that story is considered done.
- Old pages are removed only in Polish (T055), after their workspace replacements exist, to keep the
  build green throughout.
- Commit after each task or logical group; `main` is branch-protected, so land via PR from
  `006-ai-runtime-os-frontend` (CI `gates` must pass).
