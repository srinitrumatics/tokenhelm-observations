"use client";

import { useRuntimeStore, type ConnStatus } from "@/lib/stores/runtime";

const LABEL: Record<ConnStatus, { text: string; dot: string }> = {
  idle: { text: "Idle", dot: "bg-slate-500" },
  connecting: { text: "Connecting…", dot: "bg-amber-400" },
  connected: { text: "Live", dot: "bg-emerald-400" },
  reconnecting: { text: "Reconnecting…", dot: "bg-amber-400 animate-pulse" },
};

/** Runtime header — connection state + the evaluation "now" + live availability. */
export function RuntimeHeader() {
  const status = useRuntimeStore((s) => s.status);
  const liveAvailable = useRuntimeStore((s) => s.liveAvailable);
  const activity = useRuntimeStore((s) => s.activity);
  const l = LABEL[status];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
      <div>
        <h1 className="text-lg font-semibold text-slate-100">Runtime</h1>
        <p className="text-xs text-slate-500">
          {activity ? `as of ${new Date(activity.now).toLocaleString()}` : "loading…"} · window{" "}
          {activity?.windowMinutes ?? 5}m
        </p>
      </div>
      {liveAvailable ? (
        <span className="flex items-center gap-2 text-xs text-slate-300">
          <span className={`h-2 w-2 rounded-full ${l.dot}`} /> {l.text}
        </span>
      ) : (
        <span className="rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-300">
          Live unavailable for this source — snapshot only
        </span>
      )}
    </div>
  );
}
