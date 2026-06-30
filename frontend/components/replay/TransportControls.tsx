"use client";

import { useEffect } from "react";
import { useReplayStore } from "@/lib/stores/replay";

/**
 * Transport controls (T035) — Play/Pause/Step/Prev/Next/Speed/Jump. The play loop
 * lives here: while playing, advance one event per tick scaled by speed. Order/totals
 * never depend on speed (SC-002).
 */
export function TransportControls() {
  const { playing, speed, position, events, play, pause, step, jump, setSpeed } = useReplayStore();
  const count = events.length;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => step(1), Math.max(120, 800 / speed));
    return () => clearInterval(id);
  }, [playing, speed, step]);

  return (
    <div
      role="toolbar"
      aria-label="Replay transport"
      className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-slate-900/40 px-3 py-2 text-sm"
    >
      <button onClick={() => step(-1)} disabled={position < 0} className="btn" title="Previous" aria-label="Previous event">
        ⏮
      </button>
      {playing ? (
        <button onClick={pause} className="btn" title="Pause" aria-label="Pause">
          ⏸
        </button>
      ) : (
        <button onClick={play} disabled={count === 0} className="btn" title="Play" aria-label="Play">
          ⏵
        </button>
      )}
      <button onClick={() => step(1)} disabled={position >= count - 1} className="btn" title="Next / Step" aria-label="Next event">
        ⏭
      </button>
      <label className="ml-2 flex items-center gap-1 text-xs text-slate-400">
        speed
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5"
        >
          {[0.5, 1, 2, 4, 8].map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
      </label>
      <input
        type="range"
        min={-1}
        max={Math.max(0, count - 1)}
        value={position}
        onChange={(e) => jump(Number(e.target.value))}
        className="ml-2 flex-1"
        aria-label="Jump to event"
      />
      <span className="tabular-nums text-xs text-slate-500">
        {position + 1}/{count}
      </span>
      <style jsx>{`
        .btn {
          border: 1px solid rgb(30 41 59);
          border-radius: 0.25rem;
          padding: 0.15rem 0.5rem;
          color: rgb(203 213 225);
        }
        .btn:disabled {
          opacity: 0.4;
        }
        .btn:focus-visible {
          outline: 2px solid rgb(14 165 233);
          outline-offset: 1px;
        }
      `}</style>
    </div>
  );
}
