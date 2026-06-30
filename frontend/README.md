# AI Runtime OS (TokenHelm)

A Next.js 15 / React 19 **runtime-first interface** over a canonical **`ObservationEvent`**
model. It replaces the original eight standalone analytics pages with five interconnected
**workspaces** — Runtime, Analytics, Replay, Explorer, Settings — so you navigate the runtime
itself rather than isolated tables. Everything is clickable, replayable, searchable, connected,
and explainable; every number is **derived from immutable ObservationEvents**.

It **never writes** to the event log (Constitution III) and surfaces unpriced calls
honestly — they count tokens but contribute no cost (Constitution V). Every view is a pure,
deterministic function of `ObservationEvent[]`, computed through the unchanged `lib/analytics`
**engine of record**, so totals reconcile decimal-exact and replay reproduces identical results.

## Workspaces

| Route | What it shows |
|-------|---------------|
| `/runtime` | **Live monitoring** — SSE event feed, running workflows / active agents / sessions / current models, reconciled cost summary. Auto-updates with no refresh. |
| `/analytics` | **Interactive analytics** — dimension tabs (overview / cost / prompt / agent / workflow / session / model / provider) rendered as treemap / bar / area / sunburst charts with click-to-cross-filter and CSV export. Each chart is paired with a reconciled data table. |
| `/replay` | **Deterministic replay** — pick a session or workflow, then Play / Pause / Step / Prev / Next / Speed / Jump through its events on a timeline; running totals reconcile with the engine. Order is fixed by `(timestamp, event_id)`, independent of playback speed. |
| `/explorer` | **Graph exploration** — React Flow views (workflow / agent / prompt / session / model) built purely from events; zoom / pan / search / node inspector with edge metrics. |
| `/settings` | Theme (dark / light / system), active-window minutes, and live-source status. |

Cross-cutting shell (every workspace): a **command palette** (`Ctrl/Cmd+K`) that searches
across all entities, a persistent **context panel** (recommendations, alerts, notifications,
pinned workflow/session), and a universal **ObservationEvent inspector** reachable from any row,
chart segment, graph node, or timeline marker — never more than three clicks between entities.

> The eight old routes (`/prompts`, `/agents`, `/workflows`, `/sessions`, `/models`,
> `/recommendations`, `/alerts`) are retired; each **redirects** into the workspace that now
> owns its capability (see `next.config.ts`), so old bookmarks and deep links keep working.

## Live model (SSE)

Live updates use **Server-Sent Events**, not WebSockets — the data flow is one-directional
(server → browser), so SSE is the simpler fit and needs no extra protocol.

- `GET /api/stream` (Node runtime) tails the JSONL log via `fs.watch` and emits each new
  `ObservationEvent` as it is appended, plus periodic keepalives and a `reset` on truncation.
  The pure tail logic (`lib/live/tail.ts`) is byte-offset based and unit-tested offline.
- `GET /api/runtime?window=<min>` returns a reconciled snapshot (active lists + cost summary),
  derived **server-side** so the browser never re-derives 100k events on the main thread.
- Streaming is only offered when the active `EVENT_SOURCE` can tail (JSONL). For DB sources the
  Runtime workspace falls back to periodic snapshot polling; `liveAvailable` reflects this.

## Prerequisites

- Node.js 20+ and npm.
- A `usage_log.jsonl` produced by the ADK cost tracker (or the demo, below).

## Setup

```bash
cd frontend
npm install
cp .env.local.example .env.local   # USAGE_LOG_PATH defaults to ../usage_log.jsonl
```

## Run

```bash
npm run dev                      # http://localhost:3000 (development)
npm run build && npm run start   # production
```

### Try it with the end-to-end demo

```bash
python ../demo/run_demo_e2e.py                                  # emits demo/demo_usage_log.jsonl
USAGE_LOG_PATH=../demo/demo_usage_log.jsonl npm run dev         # then open localhost:3000
```

The demo drives the **real** tracking pipeline (tokenhelm pricing + tokenhelm-prompt
attribution + the canonical emitter) to produce a multi-agent "research-pipeline" trace —
a coordinator delegating to researcher/writer/critic/translator sub-agents, including a
failing sub-agent that surfaces a Reliability recommendation and a `failure-spike` alert.

## Storage backends (`EVENT_SOURCE`)

All API routes read through `getEventSource()` (`lib/observation/source.ts`), so the storage
backend is swappable with one env var and **zero analytics changes**:

```bash
# Default — append-only JSONL
EVENT_SOURCE=jsonl   # (or unset)

# DuckDB for large datasets
node scripts/ingest-duckdb.mjs ../usage_log.jsonl ../usage.duckdb
EVENT_SOURCE=duckdb DUCKDB_PATH=../usage.duckdb npm run start

# Scale benchmark (default 200k events; pass 10000000 for the full target)
node scripts/bench.mjs 200000
```

## Verify

```bash
npm test         # Vitest: aggregation precision, the 5 reconciliation identities,
                 # recommendations/alerts, search/export, DuckDB sink equivalence, plus the
                 # Runtime OS suites — SSE tail, runtime/analytics-view reconciliation,
                 # replay determinism, palette search, graph build, alert immutability
npm run typecheck
npm run build    # production build (also regenerates route types)
```

The pure `lib/` parser/analytics are unit-tested offline with no API key or network
(Constitution IV). The consolidated reconciliation gate is `lib/__tests__/reconcile.test.ts`.

## How it works

- **`ObservationEvent`** (`lib/observation/event.ts`) is the only domain model. The Python
  emitter writes canonical records; `lib/observation/normalize.ts` also tolerates legacy
  records for backward compatibility.
- **`EventSource`** (`lib/observation/event-source.ts`) is the storage-agnostic seam —
  `JsonlEventSource` (v1) and `DuckDbEventSource` (scale) both implement it. See
  `../docs/event-source-plugin.md` to add your own.
- **`lib/analytics/*`** are pure functions. Each partitions ALL events into named groups +
  an explicit `unattributed` bucket, so reconciliation holds by construction. Cost is summed
  with `decimal.js` from the original strings — never floats.
- **Recommendations & alerts** (`lib/analytics/recommendations.ts`, `alerts.ts`) are
  *consumers* of those analytics — no independent aggregates. Alert lifecycle
  (acknowledge/resolve) lives in `lib/alert-state.ts` and never mutates events.
- **The workspaces are a derived visualization layer.** `lib/runtime/` (snapshot + active
  projection), `lib/replay/engine.ts` (canonical-sorted, deterministic stepper),
  `lib/graph/builders.ts` (bipartite graph builders), and `lib/analytics-view/` all read the
  same immutable events through `lib/analytics`. zustand stores (`lib/stores/*`) hold only UI
  state (selection, position, theme, pins) — never event data — so reconciliation and replay
  fidelity hold by construction.

## Accessibility & responsiveness

- WCAG AA: keyboard-operable command palette (combobox/listbox + `aria-activedescendant`),
  replay transport (`role="toolbar"`, labelled controls), live feed (`role="log"`,
  `aria-live="polite"`), nav landmarks with `aria-current`, a global `:focus-visible` ring, and
  `prefers-reduced-motion` support. Every visual-only chart is paired with an equivalent data
  table (the chart is a `<figure>`; the table carries an `sr-only` caption).
- Responsive across desktop and tablet: the sidebar collapses to icons below `md`, the context
  panel appears at `xl`, and every workspace lays out with responsive grids / wrapping toolbars.

## Docs

- `../CONTRIBUTING.md` — governance process, v1.x compatibility commitments, contribution gate
- `../docs/roadmap.md` — v1.1 epics (SDK, protocol, connectors, tooling)
- `../docs/adr/0001-core-architecture.md` — **ADR**: the five validated architectural decisions (start here)
- `../docs/architecture.md` — system architecture & the five locked constraints
- `../docs/api.md` — REST API reference (all endpoints)
- `../docs/event-source-plugin.md` — adding a storage backend
- `../docs/deployment.md` — deployment & operations
