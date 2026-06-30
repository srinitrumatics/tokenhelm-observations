# Implementation Plan: AI Runtime OS Frontend

**Branch**: `006-ai-runtime-os-frontend` | **Date**: 2026-06-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-ai-runtime-os-frontend/spec.md`

## Summary

Re-architect the `frontend/` app from eight standalone analytics pages into a Runtime-first **AI
Runtime OS** with five workspaces — **Runtime, Analytics, Replay, Explorer, Settings** — unified by a
global command palette (Ctrl/Cmd+K), a persistent context panel (recommendations/alerts/pins), and a
universal ObservationEvent inspector reachable from every entity.

Technical approach: keep the platform's **analytics engine of record untouched** (`lib/analytics/*`,
`lib/observation/*`) and build the new UI strictly on top of it as a **derived visualization layer**.
Live monitoring is delivered by a frontend-owned **SSE** route that tails the append-only **JSONL**
log (`USAGE_LOG_PATH`); DuckDB/Postgres sources render as static snapshots with no live feed in v1.
Replay is a deterministic client stepper over events sorted by **(timestamp, event_id)** — the same
canonical order as `sortEvents`, so replay order equals analytics order. Every number shown must
reconcile exactly with `lib/analytics` (zero mismatch), enforced by the existing reconciliation test
gate extended to the new views. No backend, protocol, SDK, or storage changes.

## Technical Context

**Language/Version**: TypeScript 5.x on Node ≥ 20 (Next.js 15 App Router, React 19).

**Primary Dependencies**: Next.js 15, React 19, Tailwind CSS, `decimal.js`, `zod` (existing);
`recharts` (existing — bar/area/line/treemap); **new**: a graph renderer (**React Flow /
`@xyflow/react`**), an advanced-chart library for sunburst/heatmap/sankey (**`@nivo/*`** — decided in
research), and a lightweight state container (**Zustand** — decided in research). Live transport is
**SSE** via a Next.js Route Handler using Node `fs.watch`/incremental read (no new runtime dependency).

**Storage**: None added. Read-only over ObservationEvents through the existing `getEventSource()`
abstraction (`jsonl` default, `duckdb`/`postgres` snapshot). The immutable JSONL log is the live
source; the platform's `lib/analytics` remains the single source of truth for every metric.

**Testing**: Vitest + Testing Library (existing, **offline, no API key**) for stores, derivations,
SSE framing, replay determinism, and reconciliation parity. Reuse `lib/__tests__/reconcile.ts`
identities against the rebuilt views. (E2E/visual perf checks are manual via `quickstart.md`;
Playwright is out of scope for v1.)

**Target Platform**: Modern evergreen browsers; **desktop and tablet** (phone layout out of scope).

**Project Type**: Single web frontend (the existing `frontend/` Next.js app — no new project).

**Performance Goals**: workspace switch < 200 ms; initial workspace load < 2 s; live update < 500 ms
(JSONL/SSE path); search < 500 ms; replay start < 500 ms; graph interactive to 5,000 nodes; usable to
100,000 ObservationEvents.

**Constraints**: derived-only (no authoritative aggregation in the UI); **zero reconciliation
mismatch** vs `lib/analytics`; ObservationEvents immutable (UI is read-only over events); alert/rec
lifecycle state never mutates events; offline-testable; WCAG AA; dark mode; responsive.

**Scale/Scope**: 5 workspaces, ~8 analytics dimensions rebuilt as interactive charts, 5 graph views,
8 client stores, 1 SSE stream, 100k-event / 5k-node targets.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution (v1.0.0) is written for the **Python ADK cost-tracking demos**; three of its
five principles (I One-Pattern-Per-Demo, II Idiomatic-ADK, III Universal-Cost-Tracking) govern the
Python tracker and do not apply to a read-only frontend that touches none of it. The two that do
apply — plus the platform's own architectural invariants (the de-facto gates established by specs
001/002) — are honored as follows:

| Principle / Invariant | Applies? | How this plan complies |
|----------------------|----------|------------------------|
| I. One Pattern Per Demo | No | Frontend feature; does not touch the agent demos. |
| II. Idiomatic ADK First | No | No ADK/Python code changed. |
| III. Universal Cost Tracking (NON-NEGOTIABLE) | Indirect | No change to `cost_tracking.py` or either tracking seam; the Python emitter and `verify_tracking.py` are untouched, so tracking coverage cannot regress. |
| IV. Offline Verifiability | **Yes** | All new logic (SSE framing, tail parsing, replay stepper, derivations, reconciliation) is unit-tested under Vitest with **no API key / no network**, using JSONL fixtures. |
| V. Pricing Transparency | **Yes** | Unpriced calls shown at zero cost and clearly marked; the UI never invents a price (FR-019). Cost always rendered from the original Decimal strings via `lib/analytics`. |
| **Derived-analytics / engine-of-record** (001/002 invariant) | **Yes** | UI computes no authoritative metric; all numbers come from `lib/analytics` and must reconcile exactly (FR-007, SC-010/011). |
| **Immutable events** (001/002 invariant) | **Yes** | Read-only over events; alert/rec lifecycle state isolated from `ObservationEvent` (FR-014). |
| **EventSource abstraction** (002 invariant) | **Yes** | Reads via `getEventSource()`; SSE tail is JSONL-specific and degrades to snapshot for DB sources without bypassing the interface. |
| **Reconciliation gate** (002 invariant) | **Yes** | The five reconciliation identities (`reconcile.ts`) are re-run against the rebuilt workspace views. |

**Result: PASS** (no violations). One scope note recorded in Complexity Tracking: the constitution's
text predates frontend work, so the *effective* gates here are principles IV/V plus the platform
invariants. Extending the constitution to cover frontend explicitly is recommended but not required
for this plan and is out of scope for this feature.

## Project Structure

### Documentation (this feature)

```text
specs/006-ai-runtime-os-frontend/
├── plan.md              # This file
├── research.md          # Phase 0 — library + transport decisions
├── data-model.md        # Phase 1 — view-model entities & store shapes (derived, not stored)
├── quickstart.md        # Phase 1 — runnable validation scenarios
├── contracts/           # Phase 1 — SSE stream contract, consumed REST contracts, store contracts
│   ├── sse-events.md
│   ├── rest-consumed.md
│   └── stores.md
└── tasks.md             # Phase 2 — created by /speckit-tasks (NOT here)
```

### Source Code (repository root)

All work is inside the existing `frontend/` app. The new UI is additive at the module level but
**replaces** the old page routes (FR-001/FR-022). The analytics/observation libraries are reused
unchanged as the reconciliation oracle.

```text
frontend/
├── app/
│   ├── layout.tsx                 # AppShell: sidebar (5 workspaces) + top bar + context panel
│   ├── page.tsx                   # → Runtime workspace (default route)
│   ├── runtime/page.tsx           # Runtime Workspace (live feed, running/active, cost summary)
│   ├── analytics/page.tsx         # Analytics Workspace (dimension tabs + interactive charts + export)
│   ├── replay/page.tsx            # Replay Workspace (transport, timeline, inspector)
│   ├── explorer/page.tsx          # Explorer Workspace (React Flow graph views)
│   ├── settings/page.tsx          # Settings (active-window, theme, source info)
│   ├── api/
│   │   ├── stream/route.ts        # NEW: SSE tail of the JSONL log (live events)
│   │   ├── runtime/route.ts       # NEW: current snapshot for Runtime (active entities, cost)
│   │   └── (existing routes reused: overview, prompts, agents, workflows, sessions, models,
│   │        recommendations, alerts, search, export, usage)
│   └── (REMOVED standalone pages: prompts/ agents/ workflows/ sessions/ models/ recommendations/
│        alerts/ — their views are rebuilt inside the workspaces)
├── components/
│   ├── shell/                     # AppShell, Sidebar, TopBar, ContextPanel, CommandPalette, NotificationCenter
│   ├── runtime/                   # LiveEventFeed, RunningWorkflows, ActiveAgents/Sessions, CostSummary
│   ├── analytics/                 # Treemap, Heatmap, Sunburst, Sankey, Area, Bar, Timeline wrappers + tabs
│   ├── replay/                    # Transport controls, Timeline, EventInspector
│   ├── explorer/                  # GraphCanvas (React Flow), NodeInspector, EdgeMetric, graph-builders
│   └── inspector/                 # ObservationEventInspector (shared)
├── lib/
│   ├── stores/                    # NEW: runtime, replay, selection, graph, search, alert, recommendation, settings (Zustand)
│   ├── live/                      # NEW: tail.ts (server fs.watch/incremental read), sse.ts (framing), useLiveEvents.ts (client)
│   ├── runtime/                   # NEW: deriveActive.ts (rolling-window projection) — derived only
│   ├── graph/                     # NEW: buildWorkflowGraph/agent/prompt/session/model (derive nodes+edges from events)
│   ├── analytics/                 # REUSED unchanged (engine of record)
│   ├── observation/               # REUSED unchanged (canonical model, replay.ts, sortEvents, getEventSource)
│   └── __tests__/                 # Extended: reconciliation parity for rebuilt views, replay determinism, SSE framing, tail
└── (package.json: + @xyflow/react, + @nivo/* , + zustand)
```

**Structure Decision**: Single Next.js app (`frontend/`). New presentation/state/live modules are
added under `components/`, `lib/stores`, `lib/live`, `lib/runtime`, `lib/graph`; the old standalone
page routes are removed and rebuilt inside the five workspace routes. `lib/analytics` and
`lib/observation` are reused verbatim as the derivation/reconciliation oracle — no edits, preserving
specs 001/002 guarantees.

## Complexity Tracking

| Violation / Note | Why Needed | Simpler Alternative Rejected Because |
|------------------|------------|-------------------------------------|
| New deps: `@xyflow/react`, `@nivo/*`, `zustand` | Spec mandates interactive graph (US4), sunburst/heatmap/sankey (US2), and cross-workspace persistent selection (US5/FR-016) that `recharts` + React context don't cover ergonomically at 5k-node / 100k-event scale | Pure-recharts/custom SVG for sunburst/heatmap/sankey and prop-drilling/context for 8 cross-cutting stores were rejected as higher-effort and more error-prone; see research.md |
| Constitution scope mismatch (frontend not covered by Python-centric constitution) | The feature is legitimately frontend; principles I–III are inapplicable by construction | Not a code-complexity violation — recorded so the planning gate is honest; extending the constitution is recommended separately |
