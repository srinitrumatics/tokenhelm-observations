"use client";

import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useRuntimeStore } from "@/lib/stores/runtime";
import { useSelectionStore } from "@/lib/stores/selection";

/**
 * Live event feed — virtualized list of the most recent ObservationEvents (SC-007).
 * Each row is clickable and opens the universal inspector (everything clickable).
 */
export function LiveEventFeed() {
  const buffer = useRuntimeStore((s) => s.buffer);
  const openInspector = useSelectionStore((s) => s.openInspector);
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: buffer.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 10,
  });

  return (
    <section className="rounded border border-slate-800 bg-slate-900/40">
      <div className="border-b border-slate-800 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Live event feed ({buffer.length})
      </div>
      {buffer.length === 0 ? (
        <p className="px-3 py-6 text-center text-xs text-slate-600">
          No recent events. Append to the log to see live activity.
        </p>
      ) : (
        <div
          ref={parentRef}
          role="log"
          aria-label="Live ObservationEvent feed"
          aria-live="polite"
          aria-relevant="additions"
          className="max-h-80 overflow-auto"
        >
          <div style={{ height: virtualizer.getTotalSize(), position: "relative", width: "100%" }}>
            {virtualizer.getVirtualItems().map((vi) => {
              const e = buffer[vi.index];
              return (
                <button
                  key={e.event_id}
                  onClick={() => openInspector({ event: e })}
                  className="absolute left-0 top-0 flex w-full items-center gap-3 px-3 py-2 text-left text-xs hover:bg-slate-800/60"
                  style={{ height: vi.size, transform: `translateY(${vi.start}px)` }}
                >
                  <span className="w-16 shrink-0 tabular-nums text-slate-500">
                    {new Date(e.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="w-28 shrink-0 truncate text-slate-300">{e.model}</span>
                  <span className="w-24 shrink-0 truncate text-slate-400">{e.agent}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">{e.total_tokens} tok</span>
                  <span className="ml-auto shrink-0 tabular-nums text-emerald-300">
                    {e.cost} {e.currency}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
