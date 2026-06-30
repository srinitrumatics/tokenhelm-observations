import { NextResponse } from "next/server";
import { getEventSource } from "@/lib/observation/source";
import { buildRuntimeSnapshot } from "@/lib/runtime/snapshot";

/**
 * GET /api/runtime — snapshot for the Runtime Workspace (contracts/rest-consumed.md).
 * Also the refetch target after an SSE `reset`. costSummary is computeSummary over the
 * same events, so it reconciles exactly (FR-007). `liveAvailable` is true only for the
 * JSONL source; DuckDB/Postgres run snapshot-only (no live feed) in v1.
 *
 * Read-only: never mutates the event source (Constitution III).
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const windowMinutes = Math.max(1, Number(url.searchParams.get("window")) || 5);
    const kind = (process.env.EVENT_SOURCE ?? "jsonl").toLowerCase();
    const liveAvailable = kind === "jsonl";

    const source = getEventSource();
    const { events, source: src } = await source.read();
    const snapshot = buildRuntimeSnapshot(events, { windowMinutes, source: src, liveAvailable });

    return NextResponse.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read runtime snapshot";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
