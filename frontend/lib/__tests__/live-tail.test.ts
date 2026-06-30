import { describe, it, expect } from "vitest";
import { readNewEvents, initialTailState, parseTailChunk } from "@/lib/live/tail";
import { makeTempLog, appendLines, truncateLog, removeLog } from "./stubs/temp-log";
import { rawEvent } from "./stubs/make-event";

/**
 * US1 — SSE tail framing (T012). Proves the incremental tail emits exactly the newly
 * appended events, signals a reset on truncation, and de-dupes/carries partial lines.
 * Fully offline (temp file, no server).
 */

const line = (o: Record<string, unknown> = {}) => JSON.stringify(rawEvent(o));

describe("live tail", () => {
  it("emits only newly appended events", async () => {
    const p = await makeTempLog();
    await appendLines(p, [line({ event_id: "a" }), line({ event_id: "b" })]);

    let r = await readNewEvents(p, initialTailState(0));
    expect(r.events.map((e) => e.event_id)).toEqual(["a", "b"]);

    // No new bytes → nothing emitted.
    r = await readNewEvents(p, r.state);
    expect(r.events).toEqual([]);

    // Append one more → only that one is emitted.
    await appendLines(p, [line({ event_id: "c" })]);
    r = await readNewEvents(p, r.state);
    expect(r.events.map((e) => e.event_id)).toEqual(["c"]);

    await removeLog(p);
  });

  it("signals reset when the log is truncated/rotated", async () => {
    const p = await makeTempLog();
    await appendLines(p, [line({ event_id: "a" }), line({ event_id: "b" })]);
    const first = await readNewEvents(p, initialTailState(0));

    await truncateLog(p, ""); // shrink below the consumed offset
    const r = await readNewEvents(p, first.state);
    expect(r.reset).toBe(true);

    await removeLog(p);
  });

  it("carries an unterminated trailing line forward", () => {
    const chunk = `${line({ event_id: "x" })}\n{"partial":`;
    const r = parseTailChunk(chunk, "");
    expect(r.events.map((e) => e.event_id)).toEqual(["x"]);
    expect(r.partial).toBe('{"partial":');
  });
});
