import { promises as fs } from "node:fs";
import { normalize } from "@/lib/observation/normalize";
import type { ObservationEvent } from "@/lib/observation/event";

/**
 * Incremental tail of the append-only JSONL log (contracts/sse-events.md). Reads
 * ONLY bytes appended since the last offset, so it is O(new bytes) and meets the
 * <500 ms live target regardless of history size (SC-003). Pure helpers
 * (parseTailChunk) are unit-testable offline; readNewEvents is exercised against a
 * temp file. Strictly read-only on the log (Constitution III).
 */

export interface TailState {
  offset: number; // byte offset already consumed
  partial: string; // trailing bytes not yet terminated by a newline
}

export function initialTailState(offset = 0): TailState {
  return { offset, partial: "" };
}

/** Pure: split a freshly-read chunk into events; carry an unterminated tail forward. */
export function parseTailChunk(
  chunk: string,
  partial: string,
): { events: ObservationEvent[]; partial: string; skipped: number } {
  const text = partial + chunk;
  const segments = text.split(/\r?\n/);
  const newPartial = segments.pop() ?? ""; // last segment may be incomplete
  const events: ObservationEvent[] = [];
  let skipped = 0;
  for (const seg of segments) {
    const trimmed = seg.trim();
    if (trimmed === "") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      skipped++;
      continue;
    }
    const ev = normalize(parsed);
    if (ev) events.push(ev);
    else skipped++;
  }
  return { events, partial: newPartial, skipped };
}

export interface ReadResult {
  events: ObservationEvent[];
  state: TailState;
  reset: boolean; // true when the file shrank (truncation/rotation)
  skipped: number;
}

/** Read events appended since `state.offset`. Detects truncation and resets. */
export async function readNewEvents(path: string, state: TailState): Promise<ReadResult> {
  let st: Awaited<ReturnType<typeof fs.stat>> | null = null;
  try {
    st = await fs.stat(path);
  } catch {
    return { events: [], state, reset: false, skipped: 0 };
  }

  let { offset, partial } = state;
  let reset = false;
  if (st.size < offset) {
    // File was truncated/rotated — start over and signal a reset.
    offset = 0;
    partial = "";
    reset = true;
  }
  if (st.size === offset) {
    return { events: [], state: { offset, partial }, reset, skipped: 0 };
  }

  const handle = await fs.open(path, "r");
  try {
    const length = st.size - offset;
    const buf = Buffer.alloc(length);
    await handle.read(buf, 0, length, offset);
    const { events, partial: nextPartial, skipped } = parseTailChunk(buf.toString("utf8"), partial);
    return { events, state: { offset: st.size, partial: nextPartial }, reset, skipped };
  } finally {
    await handle.close();
  }
}

/** Current byte size of the log (used to start a live tail at EOF). */
export async function fileSize(path: string): Promise<number> {
  try {
    return (await fs.stat(path)).size;
  } catch {
    return 0;
  }
}
