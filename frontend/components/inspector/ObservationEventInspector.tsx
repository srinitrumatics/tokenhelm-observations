"use client";

import Link from "next/link";
import { useSelectionStore } from "@/lib/stores/selection";
import { hrefFor } from "@/lib/nav";
import { UNKNOWN } from "@/lib/observation/event";

/**
 * Universal ObservationEvent Inspector (FR-017) — a drawer reachable from every
 * entity. Shows raw JSON + the priced/token/latency facts and the replay position
 * when opened from Replay. Read-only; never mutates the event.
 */
export function ObservationEventInspector() {
  const target = useSelectionStore((s) => s.inspector);
  const close = useSelectionStore((s) => s.closeInspector);
  const pinWorkflow = useSelectionStore((s) => s.pinWorkflow);
  const pinSession = useSelectionStore((s) => s.pinSession);
  if (!target) return null;
  const e = target.event;

  const rows: [string, string][] = [
    ["event_id", e.event_id],
    ["timestamp", e.timestamp],
    ["provider / model", `${e.provider} / ${e.model}`],
    ["agent", e.agent],
    ["prompt hash", e.prompt_hash ?? "—"],
    ["tokens (in/out/total)", `${e.input_tokens} / ${e.output_tokens} / ${e.total_tokens}`],
    ["latency", `${e.latency_ms} ms`],
    ["cost", `${e.cost} ${e.currency}${e.metadata?.priced === false ? " (unpriced)" : ""}`],
    ["status", e.status],
    ["attribution", e.attribution_status],
  ];
  if (target.replayPosition !== undefined) rows.push(["replay position", String(target.replayPosition)]);

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-800 bg-slate-900 shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-100">ObservationEvent</h2>
        <button
          onClick={close}
          className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Close inspector"
        >
          Close ✕
        </button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-4 py-3 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-slate-500">{k}</dt>
            <dd className="break-all text-slate-200">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2 border-t border-slate-800 px-4 py-2 text-xs">
        {e.session_id && e.session_id !== UNKNOWN && (
          <Link
            href={hrefFor("session", e.session_id)}
            onClick={close}
            className="rounded border border-slate-700 px-2 py-1 text-sky-300 hover:bg-slate-800"
          >
            Open session in Replay
          </Link>
        )}
        {e.workflow_id && (
          <Link
            href={hrefFor("workflow", e.workflow_id)}
            onClick={close}
            className="rounded border border-slate-700 px-2 py-1 text-sky-300 hover:bg-slate-800"
          >
            Open workflow in Replay
          </Link>
        )}
        {e.agent && e.agent !== UNKNOWN && (
          <Link
            href={hrefFor("agent", e.agent)}
            onClick={close}
            className="rounded border border-slate-700 px-2 py-1 text-sky-300 hover:bg-slate-800"
          >
            Open agent in Explorer
          </Link>
        )}
        {e.workflow_id && (
          <button
            onClick={() => pinWorkflow(e.workflow_id ?? undefined)}
            className="rounded border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800"
          >
            📌 Pin workflow
          </button>
        )}
        {e.session_id && e.session_id !== UNKNOWN && (
          <button
            onClick={() => pinSession(e.session_id)}
            className="rounded border border-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-800"
          >
            📌 Pin session
          </button>
        )}
      </div>
      <div className="flex-1 overflow-auto border-t border-slate-800 px-4 py-3">
        <div className="mb-1 text-xs text-slate-500">Raw JSON</div>
        <pre className="whitespace-pre-wrap break-all text-[11px] leading-relaxed text-slate-300">
          {JSON.stringify(e, null, 2)}
        </pre>
      </div>
    </div>
  );
}
