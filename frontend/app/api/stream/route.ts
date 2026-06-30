import { watch } from "node:fs";
import path from "node:path";
import { resolveLogPath } from "@/lib/observation/jsonl-source";
import { readNewEvents, initialTailState, fileSize, type TailState } from "@/lib/live/tail";

/**
 * GET /api/stream — SSE live tail of the append-only JSONL log (contracts/sse-events.md).
 * Server→client only; the browser's native EventSource handles reconnect (FR-003).
 * Starts at EOF (no backfill), then emits one `event` frame per appended event; emits
 * `reset` on truncation/rotation; sends keepalive comments. Read-only on the log.
 *
 * Non-JSONL sources (DuckDB/Postgres) cannot be tailed → 409 + liveAvailable:false.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const kind = (process.env.EVENT_SOURCE ?? "jsonl").toLowerCase();
  if (kind !== "jsonl") {
    return new Response(JSON.stringify({ liveAvailable: false, reason: "non-jsonl-source" }), {
      status: 409,
      headers: { "Content-Type": "application/json" },
    });
  }

  const logPath = resolveLogPath();
  const encoder = new TextEncoder();
  let state: TailState = initialTailState(await fileSize(logPath));
  let watcher: ReturnType<typeof watch> | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;
  let reading = false;
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const drain = async () => {
        if (reading || closed) return;
        reading = true;
        try {
          const r = await readNewEvents(logPath, state);
          state = r.state;
          if (r.reset) {
            send(`event: reset\ndata: ${JSON.stringify({ reason: "truncated", newCursor: 0 })}\n\n`);
          }
          for (const ev of r.events) {
            send(`event: event\nid: ${state.offset}\ndata: ${JSON.stringify(ev)}\n\n`);
          }
        } catch {
          /* transient read error — ignore, next change retries */
        } finally {
          reading = false;
        }
      };

      send(": connected\n\n");
      try {
        // Watch the directory so file rotation/creation is observed too.
        watcher = watch(path.dirname(logPath), (_type, filename) => {
          if (!filename || filename === path.basename(logPath)) void drain();
        });
      } catch {
        /* directory watch unavailable on this platform */
      }
      keepAlive = setInterval(() => send(": keepalive\n\n"), 15_000);
    },
    cancel() {
      closed = true;
      watcher?.close();
      if (keepAlive) clearInterval(keepAlive);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
    },
  });
}
