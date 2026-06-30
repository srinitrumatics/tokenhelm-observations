# Contract: Live SSE Stream

**Endpoint**: `GET /api/stream` (Next.js Route Handler, `runtime = "nodejs"`)
**Media type**: `text/event-stream` (Server-Sent Events)
**Direction**: server → client only. Client uses the native `EventSource` API (auto-reconnect).
**Source**: tails the append-only JSONL log at `USAGE_LOG_PATH`. Returns immediately with a stream;
emits one frame per newly-appended canonical event line.

## Query parameters

| Param | Type | Default | Meaning |
|-------|------|---------|---------|
| `since` | string (cursor) | last EOF | Resume cursor (byte offset or line index) for de-dupe after reconnect. Omitted ⇒ start from current EOF (live tail, no backfill). |

## Frame types

### `event: event` (default) — a new ObservationEvent
```
event: event
id: <cursor>
data: {"event_id":"...","timestamp":"...","provider":"gemini", ... full canonical ObservationEvent JSON ... }

```
- `id` is the monotonic cursor; the browser returns it as `Last-Event-ID` on reconnect so the server
  can resume and the client can de-dupe.
- `data` is exactly one normalized `ObservationEvent` (same shape `/api/overview` returns).

### `event: reset` — log truncated/rotated
```
event: reset
data: {"reason":"truncated","newCursor":0}

```
Client MUST clear its live buffer and refetch the snapshot (`GET /api/runtime`) before resuming.

### `: keepalive` — comment heartbeat (~15s)
```
: keepalive
```
Ignored by the client; keeps intermediaries from closing an idle connection.

## Behavior contract

- **Availability**: only meaningful when the active event source is **JSONL**. For DuckDB/Postgres the
  endpoint responds `409 Conflict` with `{ "liveAvailable": false, "reason": "non-jsonl-source" }`;
  the UI then runs in snapshot mode (no live feed).
- **Latency**: a line appended to the log is emitted as a frame in **< 500 ms** (SC-003).
- **Incrementality**: the server reads only bytes after the last offset; history is never re-sent.
- **Ordering**: frames are emitted in file-append order; the client inserts into its buffer and the
  Runtime projection re-derives "active" using `(timestamp, event_id)` canonical order.
- **No mutation**: the endpoint is strictly read-only on the log.
- **Errors**: malformed/partial trailing line is buffered until its newline arrives; a permanently
  unparseable line is skipped and counted (not emitted), matching platform tolerance.

## Client consumption (informative)
`useLiveEvents()` opens `new EventSource('/api/stream')`, pushes `event` frames into `runtimeStore`'s
bounded ring buffer, handles `reset` by refetching `/api/runtime`, and surfaces `connecting /
connected / reconnecting / idle` from the `EventSource.readyState` + error events.
