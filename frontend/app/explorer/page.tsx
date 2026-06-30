"use client";

import { useEffect, useMemo } from "react";
import { useObservations } from "@/lib/useObservations";
import { useGraphStore } from "@/lib/stores/graph";
import { buildGraph, type GraphModel } from "@/lib/graph/builders";
import { GraphCanvas } from "@/components/explorer/GraphCanvas";
import { ViewSwitcher, GraphSearch, NodeInspector } from "@/components/explorer/ExplorerPanels";

/**
 * Explorer Workspace (US4) — interactive graph views (workflow/agent/prompt/session/
 * model) built purely from events. Search filters nodes; selecting a node shows its
 * metrics + a deep link to its entity. Deep-link entry: ?view=&node=.
 */
export default function ExplorerPage() {
  const { data, loading } = useObservations();
  const events = useMemo(() => data?.events ?? [], [data]);
  const { view, query, selectedNodeId, setView, setQuery, selectNode } = useGraphStore();

  // Deep-link entry from other workspaces (?view=agent&node=...).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const v = p.get("view");
    if (v === "workflow" || v === "agent" || v === "prompt" || v === "session" || v === "model") {
      setView(v);
    }
    const node = p.get("node");
    if (node) setQuery(node);
  }, [setView, setQuery]);

  const full = useMemo(() => buildGraph(view, events), [view, events]);

  // Apply the node filter (keep matching nodes + edges among them).
  const model: GraphModel = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return full;
    const nodes = full.nodes.filter((n) => n.label.toLowerCase().includes(q));
    const ids = new Set(nodes.map((n) => n.id));
    return { view: full.view, nodes, edges: full.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
  }, [full, query]);

  const selected = useMemo(
    () => model.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [model, selectedNodeId],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-slate-100">Explorer</h1>
        <div className="flex items-center gap-2">
          <GraphSearch value={query} onChange={setQuery} />
        </div>
      </div>
      <ViewSwitcher view={view} onChange={setView} />
      {loading && <p className="text-sm text-slate-500">Loading…</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <GraphCanvas model={model} selectedId={selectedNodeId} onSelect={selectNode} />
        <NodeInspector node={selected} model={full} />
      </div>
      <p className="text-xs text-slate-600">
        {model.nodes.length} nodes · {model.edges.length} edges
      </p>
    </div>
  );
}
