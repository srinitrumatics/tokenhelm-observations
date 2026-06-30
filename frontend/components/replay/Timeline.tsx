"use client";

import { useMemo } from "react";
import { useReplayStore } from "@/lib/stores/replay";
import { useSelectionStore } from "@/lib/stores/selection";
import { toTimeline } from "@/lib/replay/engine";

/**
 * Replay timeline (T036) — the execution chain (workflow → agent → prompt → tool →
 * model → response). The current position is highlighted; clicking a node jumps there
 * and opens the inspector.
 */
const LANE_COLOR: Record<string, string> = {
  tool: "text-amber-300",
  model: "text-sky-300",
  response: "text-emerald-300",
  agent: "text-violet-300",
  prompt: "text-slate-300",
  workflow: "text-slate-300",
};

export function Timeline() {
  // Select the raw events (stable ref) and derive the timeline with useMemo — calling
  // s.timeline() inside the selector returns a fresh array each read and breaks snapshot caching.
  const events = useReplayStore((s) => s.events);
  const position = useReplayStore((s) => s.position);
  const jump = useReplayStore((s) => s.jump);
  const openInspector = useSelectionStore((s) => s.openInspector);
  const timeline = useMemo(() => toTimeline(events), [events]);

  if (timeline.length === 0) {
    return (
      <div className="rounded border border-slate-800 bg-slate-900/40 p-6 text-center text-xs text-slate-600">
        Select a session or workflow to replay.
      </div>
    );
  }

  return (
    <ol className="space-y-1">
      {timeline.map((n, i) => {
        const active = i === position;
        const played = i <= position;
        return (
          <li key={n.event_id}>
            <button
              onClick={() => {
                jump(i);
                openInspector({ event: events[i], replayPosition: i });
              }}
              className={`flex w-full items-center gap-3 rounded border px-3 py-2 text-left text-xs ${
                active
                  ? "border-sky-500 bg-sky-500/10"
                  : played
                    ? "border-slate-800 bg-slate-900/40"
                    : "border-slate-800/50 opacity-60"
              }`}
            >
              <span className="w-6 shrink-0 tabular-nums text-slate-600">{i + 1}</span>
              <span className={`w-20 shrink-0 uppercase ${LANE_COLOR[n.lane]}`}>{n.lane}</span>
              <span className="w-40 shrink-0 truncate text-slate-300">{n.label}</span>
              <span className="w-28 shrink-0 truncate text-slate-500">{n.agent}</span>
              <span className="shrink-0 tabular-nums text-slate-500">{n.tokens} tok</span>
              <span className="ml-auto shrink-0 tabular-nums text-emerald-300">{n.cost}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
