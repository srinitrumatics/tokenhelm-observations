"use client";

import { useMemo } from "react";
import { ReactFlow, Background, Controls, MiniMap, type Node, type Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { GraphModel } from "@/lib/graph/builders";

/**
 * GraphCanvas (T048) — renders a GraphModel with React Flow. Deterministic columnar
 * layout (one column per entity kind), `onlyRenderVisibleElements` for scale, nodes
 * non-draggable (positions are derived). Selecting a node lifts its id to the store.
 * A hard cap keeps very large graphs interactive and is surfaced honestly (no silent
 * truncation).
 */
const MAX_NODES = 2000;
const COL_W = 320;
const ROW_H = 56;

export function GraphCanvas({
  model,
  selectedId,
  onSelect,
}: {
  model: GraphModel;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { rfNodes, rfEdges, truncated } = useMemo(() => {
    // Cap to the costliest nodes when very large; keep edges among survivors.
    const sorted = [...model.nodes].sort((a, b) => Number(b.metrics.cost) - Number(a.metrics.cost));
    const truncated = sorted.length > MAX_NODES;
    const kept = truncated ? sorted.slice(0, MAX_NODES) : sorted;
    const keptIds = new Set(kept.map((n) => n.id));

    const kinds = [...new Set(kept.map((n) => n.kind))];
    const rowByKind: Record<string, number> = {};

    const rfNodes: Node[] = kept.map((n) => {
      const col = kinds.indexOf(n.kind);
      const row = (rowByKind[n.kind] = (rowByKind[n.kind] ?? 0) + 1) - 1;
      return {
        id: n.id,
        position: { x: col * COL_W, y: row * ROW_H },
        data: { label: `${n.label}\n${n.metrics.cost} · ${n.metrics.callCount}×` },
        style: {
          fontSize: 10,
          width: COL_W - 60,
          whiteSpace: "pre-line",
          border: selectedId === n.id ? "1px solid #38bdf8" : "1px solid #1e293b",
          background: selectedId === n.id ? "#0c4a6e" : "#0f172a",
          color: "#e2e8f0",
          borderRadius: 6,
        },
      };
    });

    const rfEdges: Edge[] = model.edges
      .filter((e) => keptIds.has(e.source) && keptIds.has(e.target))
      .map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: `${e.metric.count}× · ${e.metric.cost}`,
        labelStyle: { fontSize: 9, fill: "#94a3b8" },
        style: { stroke: "#334155" },
      }));

    return { rfNodes, rfEdges, truncated };
  }, [model, selectedId]);

  return (
    <div className="relative h-[60vh] rounded border border-slate-800 bg-slate-950">
      {truncated && (
        <div className="absolute left-2 top-2 z-10 rounded bg-amber-500/10 px-2 py-1 text-[10px] text-amber-300">
          Showing top {MAX_NODES} of {model.nodes.length} nodes by cost
        </div>
      )}
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onlyRenderVisibleElements
        nodesDraggable={false}
        fitView
        minZoom={0.1}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, node) => onSelect(node.id)}
      >
        <Background color="#1e293b" gap={24} />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable nodeColor="#334155" maskColor="#0f172abb" />
      </ReactFlow>
    </div>
  );
}
