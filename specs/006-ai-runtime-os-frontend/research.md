# Phase 0 Research: AI Runtime OS Frontend

All decisions below resolve the "NEEDS CLARIFICATION"/technology choices in the plan's Technical
Context. The five spec-level clarifications (SSE transport, JSONL-tail/DB-snapshot, 5-min active
window, timestamp+event_id replay order, reuse export) are already settled in the spec and are not
re-litigated here.

---

## R1. Live transport implementation (SSE in Next.js 15 App Router)

**Decision**: Implement live updates as a **Server-Sent Events** stream from a Next.js Route Handler
at `app/api/stream/route.ts` that returns a `ReadableStream` with `Content-Type: text/event-stream`.
The server tails the append-only JSONL log: open the file, seek to EOF, then on `fs.watch` "change"
events read only the newly-appended bytes, split complete lines, and `enqueue` each as one SSE
`data:` frame. The client consumes it with the native `EventSource` API (auto-reconnect built in) via
a `useLiveEvents()` hook that feeds the Runtime store.

**Rationale**: The live feed is strictly server→client, which is exactly SSE's shape; native
`EventSource` gives reconnection (FR-003) for free with zero client library. A Route Handler
returning a `ReadableStream` is the supported streaming primitive in the App Router and needs the
Node runtime (`export const runtime = "nodejs"`) for `fs`. Incremental tail (track byte offset) keeps
it O(new bytes) so the <500 ms target (SC-003) is met even on a large log.

**Edge handling**: On log **truncation/rotation** (new size < last offset) reset offset to 0 and
emit a `event: reset` frame so the client refetches the snapshot. Send a periodic `: keepalive`
comment (~15 s) to keep proxies from closing idle streams. Each emitted event carries a monotonic
cursor (byte offset or line index) so the client can de-dupe across reconnects.

**Alternatives considered**:
- **WebSocket (`/ws/events`)** — rejected: bidirectional and not native to Next.js serverless/route
  handlers (needs a custom server), with no benefit for a one-way feed.
- **Client polling** — rejected: cannot meet <500 ms and re-parses on every tick.
- **`chokidar`** for watching — rejected: `fs.watch` is sufficient and avoids a dependency; chokidar
  remains a fallback if cross-platform `fs.watch` flakiness appears in testing.

---

## R2. Graph rendering library (Explorer, US4)

**Decision**: **React Flow (`@xyflow/react`)**.

**Rationale**: Purpose-built for interactive node/edge graphs with first-class zoom, pan,
collapse/expand, custom nodes, minimap, and controlled viewport — directly covering FR-011. It
renders only what's needed and supports the controlled-state model our Graph store needs. The spec
explicitly names React Flow.

**5,000-node performance (NFR-004/SC-008)**: enable `onlyRenderVisibleElements`, memoize custom node
components, disconnect heavy per-node effects, and **cluster/collapse** by default (e.g., group by
workflow/agent) so the *default* view shows far fewer than 5k nodes and expansion is on demand. Run
layout (e.g., dagre/ELK) **once** off the render path and cache positions per graph view.

**Alternatives**: Cytoscape.js (powerful but heavier integration, non-React-idiomatic state), raw
visx/d3 (max control, far more bespoke code), sigma.js (great at huge graphs but weaker React
ergonomics). React Flow is the best fit-for-effort at our scale.

---

## R3. Advanced charts: sunburst, heatmap, sankey (Analytics, US2)

**Decision**: Keep **`recharts`** for bar/area/line/treemap (already in use), and add **`@nivo/*`**
(`@nivo/sunburst`, `@nivo/heatmap`, `@nivo/sankey`; optionally `@nivo/treemap`) for the chart types
recharts lacks.

**Rationale**: recharts has no native sunburst/heatmap/sankey; nivo provides all three with strong
defaults, theming (dark mode), responsive containers, and accessibility hooks. Mixing is acceptable
because **charts are pure presentation** — they bind to data already computed by `lib/analytics`, so
the library choice never affects reconciled numbers.

**Alternatives**: visx (compose-your-own; more code for sunburst/sankey), ECharts (one lib for all
but large bundle + non-React API), recharts-only with custom SVG (high effort, fragile). Standardizing
everything on nivo was considered but needlessly rewrites working recharts views.

**Bundle note**: import nivo chart packages individually and lazy-load the heavy Analytics charts
(dynamic import) so they don't inflate the Runtime first-load (SC-006).

---

## R4. Client state management (8 stores, FR-016 persistence)

**Decision**: **Zustand**, one small store per concern (runtime, replay, selection, graph, search,
alert, recommendation, settings).

**Rationale**: The spec's "everything connected / context persists across workspaces" (US5/FR-016)
needs shared state that outlives route changes and is read/written from many components. Zustand is
tiny, hook-based, renders only subscribed slices (helps the <200 ms switch target), needs no
provider tree, and persists trivially (e.g., `persist` middleware to `localStorage` for settings and
pinned items). It composes cleanly with React 19.

**Alternatives**: React Context — rejected: re-render fan-out and prop friction across 8 cross-cutting
concerns. Redux Toolkit — rejected: heavier boilerplate than this needs. URL/searchParams as the only
state — kept as a *complement* (deep-linkable selection) but insufficient alone for live/replay state.

**Determinism note**: stores hold only **derived/projected** state and UI state — never an
authoritative aggregate. Replay and runtime projections are pure functions of the event array, so
they remain reproducible and testable.

---

## R5. Replay engine (US3, FR-008/009/010)

**Decision**: A pure client-side **deterministic stepper** over the event array sorted by
`(timestamp, event_id)` (reusing `lib/observation` `sortEvents`). State = `{ position, playing,
speed }` in the replay store; `position` indexes the sorted array. Play advances `position` on a
timer scaled by `speed`; Step/Prev/Next move ±1; Jump sets an index; running totals at any position
are `events.slice(0, position+1)` reduced through the **same** `lib/analytics` reducers (so replay
totals reconcile with analytics).

**Rationale**: Indexing a canonically-sorted immutable array makes replay 100% deterministic
(SC-002) by construction and guarantees replay order == analytics order (the clarified ordering key).
Deriving totals from `lib/analytics` rather than a bespoke accumulator preserves zero-mismatch.

**Start latency (SC-009)**: sort once on load and memoize; transport then operates on indices, so
play begins in O(1).

**Alternatives**: event-sourced reducer with snapshots (overkill at 100k events), wall-clock-timed
replay from raw timestamps (non-deterministic, gaps) — rejected.

---

## R6. Large-data handling (100k events, SC-007)

**Decision**: (a) **Virtualize** long lists/feeds and any retained tables (e.g.,
`@tanstack/react-virtual`) so the DOM holds only visible rows; (b) compute analytics/projections in
**memoized pure selectors** keyed by the event array + active filter, mirroring the existing
`app/page.tsx` "fetch once, recompute in-memory" pattern; (c) if a derivation ever exceeds the frame
budget at 100k, move it to a **Web Worker** (the functions are pure, so this is mechanical) — treated
as a fallback, not a default. Live tail only ever processes *new* bytes, never re-parses history.

**Rationale**: Meets the 100k usability target without premature complexity; virtualization is the
standard answer for long feeds, and memoized selectors keep workspace switches < 200 ms.

**Alternatives**: server-side pagination/aggregation — rejected as it would push logic into the
backend (out of scope) and risk diverging from the reconciliation oracle.

---

## R7. Accessibility, dark mode, responsiveness (FR-021/SC-012)

**Decision**: Tailwind `dark:` class strategy driven by the settings store (system default +
toggle, persisted). Keyboard-first: command palette (Ctrl/Cmd+K), workspace switching, and replay
transport all reachable without a mouse; visible focus rings; ARIA roles on feed/timeline/graph
controls; charts paired with accessible summaries/tables where a visual-only chart would fail WCAG
AA. Layouts use responsive grid breakpoints for desktop + tablet (phone explicitly out of scope).

**Rationale**: Directly satisfies NFR-006/007/008 with the styling system already in the project.

---

## Summary of new dependencies

| Package | Purpose | Spec driver |
|---------|---------|-------------|
| `@xyflow/react` (React Flow) | Explorer graph views | US4 / FR-011 |
| `@nivo/sunburst`, `@nivo/heatmap`, `@nivo/sankey` | Chart types recharts lacks | US2 / FR-005 |
| `zustand` | 8 cross-workspace stores, persistence | US5 / FR-013/016 |
| `@tanstack/react-virtual` | Virtualized live feed / long lists | SC-007 |

No backend, protocol, SDK, or storage dependency is added. SSE uses Node `fs` (built-in).
