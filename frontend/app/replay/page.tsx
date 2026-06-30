"use client";

import { useEffect, useMemo, useState } from "react";
import { useObservations } from "@/lib/useObservations";
import { useReplayStore } from "@/lib/stores/replay";
import { UNKNOWN } from "@/lib/observation/event";
import { TransportControls } from "@/components/replay/TransportControls";
import { Timeline } from "@/components/replay/Timeline";
import { runningTotals, type ReplaySelection } from "@/lib/replay/engine";

/**
 * Replay Workspace (US3) — deterministic replay of a selected session/workflow. Loads
 * all events once, derives selectable workflows/sessions, and accepts a deep-link
 * (?type=&id=) from any entity. Running totals reconcile with the engine of record.
 */
export default function ReplayPage() {
  const { data, loading } = useObservations();
  const events = useMemo(() => data?.events ?? [], [data]);
  const load = useReplayStore((s) => s.load);
  const selection = useReplayStore((s) => s.selection);
  // Derive totals from raw state (events + position) so the selector returns a stable
  // reference; s.totals() would recompute a fresh object on every read.
  const replayEvents = useReplayStore((s) => s.events);
  const position = useReplayStore((s) => s.position);
  const totals = useMemo(() => runningTotals(replayEvents, position), [replayEvents, position]);
  const count = replayEvents.length;

  const [type, setType] = useState<ReplaySelection["type"]>("session");
  const [id, setId] = useState<string>("");

  const ids = useMemo(() => {
    const set = new Set<string>();
    for (const e of events) {
      const v = type === "session" ? e.session_id : e.workflow_id;
      if (v && v !== UNKNOWN) set.add(v);
    }
    return [...set].sort();
  }, [events, type]);

  // Deep-link entry: ?type=session|workflow&id=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const t = p.get("type");
    const qid = p.get("id");
    if ((t === "session" || t === "workflow") && qid) {
      setType(t);
      setId(qid);
    }
  }, []);

  // Build the replay session whenever the selection + events are ready.
  useEffect(() => {
    if (id && events.length) load({ type, id }, events);
  }, [type, id, events, load]);

  const costStr =
    Object.entries(totals.costByCurrency).map(([c, v]) => `${v} ${c}`).join(" · ") || "0";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-slate-100">Replay</h1>
        <div className="flex items-center gap-2 text-xs">
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value as ReplaySelection["type"]);
              setId("");
            }}
            aria-label="Replay selection type"
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1"
          >
            <option value="session">session</option>
            <option value="workflow">workflow</option>
          </select>
          <select
            value={id}
            onChange={(e) => setId(e.target.value)}
            aria-label={`Pick a ${type} to replay`}
            className="min-w-48 max-w-[60vw] rounded border border-slate-700 bg-slate-900 px-2 py-1"
          >
            <option value="">— pick a {type} —</option>
            {ids.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <p className="text-sm text-slate-500">Loading…</p>}

      {selection && (
        <div className="flex flex-wrap gap-4 text-xs text-slate-400">
          <span>Events: <b className="text-slate-200">{count}</b></span>
          <span>Played calls: <b className="text-slate-200">{totals.callCount}</b></span>
          <span>Tokens: <b className="text-slate-200">{totals.totalTokens.toLocaleString()}</b></span>
          <span>Cost: <b className="text-emerald-300">{costStr}</b></span>
        </div>
      )}

      <TransportControls />
      <Timeline />
    </div>
  );
}
