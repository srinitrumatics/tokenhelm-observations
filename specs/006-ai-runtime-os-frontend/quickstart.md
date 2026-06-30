# Quickstart & Validation: AI Runtime OS Frontend

Runnable scenarios that prove the feature works end-to-end. All validation is **offline** (no API
key); a representative `usage_log.jsonl` is the data source. Commands run from `frontend/`.

## Prerequisites

```bash
cd frontend
npm install            # adds @xyflow/react, @nivo/*, zustand, @tanstack/react-virtual
# Point the app at a representative log (defaults to ../usage_log.jsonl)
# Optional: generate a richer trace from the backend (no API key needed):
#   (repo root)  .venv/Scripts/python.exe demo/run_demo_e2e.py   # writes demo/demo_usage_log.jsonl
# then set USAGE_LOG_PATH in frontend/.env.local accordingly.
```

## Automated checks (the real gate — offline)

```bash
npm test            # Vitest: stores, derivations, replay determinism, SSE framing/tail, reconciliation parity
npm run typecheck   # tsc --noEmit
npm run build       # production build of all five workspaces
npm run lint
```

**Must hold:**
- **Reconciliation parity** — the rebuilt workspace views feed the same five identities in
  `lib/__tests__/reconcile.ts`; every workspace total equals the `lib/analytics` oracle (SC-010/011).
- **Replay determinism** — a test loads a selection twice and asserts identical event order and
  identical end totals (SC-002), with events ordered by `(timestamp, event_id)`.
- **SSE framing/tail** — a test appends lines to a temp JSONL and asserts the tail emits exactly the
  new events as SSE frames, handles a truncation `reset`, and de-dupes on resume (no network).
- **deriveActive** — given timestamps around a fixed `now`, asserts only entities within the 5-min
  window are "active".

## Manual scenarios (map to user stories)

### US1 — Runtime Monitoring (live)
1. `npm run dev`; open `/` (Runtime). 2. Append an event to the JSONL log:
   ```bash
   # from repo root, emit two more events with no API key:
   .venv/Scripts/python.exe verify_tracking.py
   ```
3. **Expect**: the live feed shows the new events **without refresh** (< 500 ms); a running workflow/
   active agent appears; the cost summary increments and matches `/api/runtime`'s `costSummary`.
4. Switch `EVENT_SOURCE=duckdb` (after ingest) → **Expect** a "live unavailable for this source"
   state and a static snapshot (no feed).

### US2 — Interactive Analytics
Open `/analytics`; cycle tabs (Overview/Cost/Prompt/Agent/Workflow/Session/Model/Provider). **Expect**
the right interactive chart (treemap/heatmap/sunburst/sankey/area/bar/timeline); brushing/clicking a
segment cross-filters other views; each total equals the matching `/api/*` analytics. Click **Export**
→ CSV/JSON of the current filtered view downloads.

### US3 — Replay
Open `/replay`; pick a session/workflow. Use Play/Pause/Step/Prev/Next/Speed/Jump. **Expect** the
timeline (workflow→agent→prompt→tool→model→response) and the inspector stay in sync; replaying the
same selection twice yields the identical sequence and end totals; changing speed never changes order.

### US4 — Graph Explorer
Open `/explorer`; choose each graph view. **Expect** zoom/pan/collapse/expand/in-graph search work;
node inspector shows metrics + a path to its ObservationEvents; edges show their metric. Load a 5k-node
fixture → **Expect** the default clustered view stays interactive.

### US5 — Context Navigation (3-click)
From any entity, navigate workflow→agent→prompt→tool→model→ObservationEvent. **Expect** every hop is a
link, the selection persists across workspace switches, and any target is ≤ 3 clicks away.

### US6 — Persistent Context Panel
**Expect** recommendations/alerts/notifications visible in the right panel across all workspaces; pin a
workflow and a session and confirm they persist; acknowledge/resolve an alert and confirm no
ObservationEvent changes (re-run `npm test` reconciliation to prove totals unchanged).

## Definition of done (validation)
- `npm test`, `npm run typecheck`, `npm run build`, `npm run lint` all pass.
- Reconciliation parity + replay determinism + SSE tail tests green.
- The five workspaces replace the old eight pages (old routes gone), and the manual scenarios above
  pass on a representative log.
- Performance spot-checks meet SC targets (switch <200ms, load <2s, live <500ms, search <500ms,
  replay start <500ms) on the representative dataset.
