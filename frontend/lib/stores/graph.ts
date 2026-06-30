"use client";

import { create } from "zustand";
import type { GraphView } from "@/lib/graph/builders";

/**
 * graphStore (T047) — Explorer view + interaction state (contracts/stores.md). Holds
 * UI state only (selected node, collapsed set, search query); the graph itself is a
 * pure projection rebuilt from events.
 */
interface GraphState {
  view: GraphView;
  selectedNodeId: string | null;
  query: string;
  collapsed: Set<string>;
  setView: (v: GraphView) => void;
  selectNode: (id: string | null) => void;
  setQuery: (q: string) => void;
  toggleCollapse: (id: string) => void;
}

export const useGraphStore = create<GraphState>((set, get) => ({
  view: "workflow",
  selectedNodeId: null,
  query: "",
  collapsed: new Set<string>(),
  setView: (view) => set({ view, selectedNodeId: null }),
  selectNode: (selectedNodeId) => set({ selectedNodeId }),
  setQuery: (query) => set({ query }),
  toggleCollapse: (id) => {
    const collapsed = new Set(get().collapsed);
    if (collapsed.has(id)) collapsed.delete(id);
    else collapsed.add(id);
    set({ collapsed });
  },
}));
