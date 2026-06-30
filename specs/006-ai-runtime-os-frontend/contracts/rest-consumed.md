# Contract: REST Endpoints Consumed / Added

The UI is a derived layer over the platform's existing API. **Existing routes are reused unchanged**
(their response shapes are the contract); **two routes are added** for runtime. No existing route's
schema is modified.

## Added routes

### `GET /api/runtime`
Snapshot for the Runtime Workspace (also the refetch target after an SSE `reset`).
**Response** `200`:
```json
{
  "activity": {
    "windowMinutes": 5,
    "now": "2026-06-29T11:50:31.400839+00:00",
    "liveAvailable": true,
    "runningWorkflows": [{ "kind": "workflow", "key": "wf_x", "lastActivity": "...", "callCount": 3, "cost": "0.0012", "status": "active" }],
    "activeAgents": [ /* ActiveEntity[] */ ],
    "activeSessions": [ /* ActiveEntity[] */ ],
    "currentModels": [ /* ActiveEntity[] */ ]
  },
  "costSummary": { "costByCurrency": { "USD": "0.0262335" }, "totalTokens": 41685, "callCount": 33 },
  "meta": { "source": "<path-or-dsn-label>", "liveAvailable": true }
}
```
- `costSummary` MUST equal `computeSummary(events)` for the same set (reconciliation).
- `liveAvailable=false` when the source is DuckDB/Postgres.

### `GET /api/stream`
SSE live tail — see [sse-events.md](./sse-events.md).

## Reused routes (contract = current behavior, unchanged)

| Route | Used by | Notes |
|-------|---------|-------|
| `GET /api/usage` | bootstrap / 001 parity | `{ records, summary, meta }`, malformed lines skipped+counted |
| `GET /api/overview` | Runtime + Analytics(Overview) | normalized event stream + summary |
| `GET /api/prompts` | Analytics(Prompt), search, prompt-version compare | leaderboard + `unattributed` |
| `GET /api/agents` | Analytics(Agent), Explorer(agent graph) | rollups + roots + `unattributed` |
| `GET /api/workflows` | Analytics(Workflow), Explorer(workflow graph), replay selection | per-workflow totals |
| `GET /api/sessions` | Analytics(Session), Session replay selection | session timelines |
| `GET /api/models` | Analytics(Model/Provider) | model + provider analytics |
| `GET /api/recommendations` , `/api/recommendations/[id]` | Context panel | consumed, lifecycle via state lib |
| `GET /api/alerts` , `/api/alerts/[id]` , `…/acknowledge` , `…/resolve` | Context panel | lifecycle never mutates events |
| `GET /api/search` | Command palette (Ctrl/Cmd+K) | universal search, < 500 ms |
| `GET /api/export` | Analytics export action | CSV/JSON of current filtered view |

## Cross-cutting contract rules

- Every route reads through `getEventSource()`; switching `EVENT_SOURCE` changes nothing in these
  shapes (constraint #2).
- All cost values are Decimal **strings**; the client never does float math on cost.
- Any total the UI renders MUST be traceable to one of these endpoints' outputs (no UI-side
  authoritative aggregation) — FR-007 / SC-011.
