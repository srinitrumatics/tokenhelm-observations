"use client";

import Link from "next/link";
import { GRAPH_VIEWS, type GraphModel, type GraphNode, type GraphView } from "@/lib/graph/builders";
import { hrefFor, type EntityKind } from "@/lib/nav";

/** ViewSwitcher (T049) — choose the Explorer graph view. */
export function ViewSwitcher({
  view,
  onChange,
}: {
  view: GraphView;
  onChange: (v: GraphView) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 text-sm">
      {GRAPH_VIEWS.map((v) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded px-3 py-1 capitalize ${
            view === v ? "bg-slate-800 text-slate-100" : "text-slate-400 hover:text-slate-100"
          }`}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

/** GraphSearch (T049) — filter nodes by label. */
export function GraphSearch({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Filter nodes…"
      className="w-48 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
    />
  );
}

/** EdgeMetric (T049) — compact edge metric formatter, used in the node inspector. */
export function EdgeMetric({ count, cost, avgLatencyMs }: { count: number; cost: string; avgLatencyMs: number }) {
  return (
    <span className="tabular-nums text-slate-500">
      {count}× · {cost} · {Math.round(avgLatencyMs)}ms
    </span>
  );
}

/** NodeInspector (T049/T050) — selected node metrics + deep links to its events. */
export function NodeInspector({ node, model }: { node: GraphNode | null; model: GraphModel }) {
  if (!node) {
    return (
      <div className="rounded border border-slate-800 bg-slate-900/40 p-4 text-xs text-slate-600">
        Select a node to inspect its metrics and connections.
      </div>
    );
  }
  const outgoing = model.edges.filter((e) => e.source === node.id);
  const incoming = model.edges.filter((e) => e.target === node.id);
  return (
    <div className="space-y-3 rounded border border-slate-800 bg-slate-900/40 p-4 text-xs">
      <div>
        <div className="text-slate-500">{node.kind}</div>
        <div className="break-all font-medium text-slate-100">{node.label}</div>
      </div>
      <dl className="grid grid-cols-2 gap-1 text-slate-400">
        <dt>Calls</dt>
        <dd className="text-right text-slate-200">{node.metrics.callCount.toLocaleString()}</dd>
        <dt>Tokens</dt>
        <dd className="text-right text-slate-200">{node.metrics.totalTokens.toLocaleString()}</dd>
        <dt>Cost</dt>
        <dd className="text-right text-emerald-300">{node.metrics.cost}</dd>
        <dt>Avg latency</dt>
        <dd className="text-right text-slate-200">{Math.round(node.metrics.avgLatencyMs)} ms</dd>
      </dl>
      <Link
        href={hrefFor(node.kind as EntityKind, node.key)}
        className="inline-block rounded border border-slate-700 px-2 py-1 text-sky-300 hover:bg-slate-800"
      >
        View {node.kind} →
      </Link>
      {(outgoing.length > 0 || incoming.length > 0) && (
        <div className="space-y-1 border-t border-slate-800 pt-2">
          <div className="text-slate-500">Connections</div>
          {outgoing.slice(0, 6).map((e) => (
            <div key={e.id} className="flex justify-between gap-2">
              <span className="truncate text-slate-400">→ {e.target.split(":").slice(1).join(":")}</span>
              <EdgeMetric count={e.metric.count} cost={e.metric.cost} avgLatencyMs={e.metric.avgLatencyMs} />
            </div>
          ))}
          {incoming.slice(0, 6).map((e) => (
            <div key={e.id} className="flex justify-between gap-2">
              <span className="truncate text-slate-400">← {e.source.split(":").slice(1).join(":")}</span>
              <EdgeMetric count={e.metric.count} cost={e.metric.cost} avgLatencyMs={e.metric.avgLatencyMs} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
