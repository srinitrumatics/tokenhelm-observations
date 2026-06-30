"use client";

import { create } from "zustand";
import type { Dimension } from "@/lib/analytics-view";

/**
 * analyticsFilterStore (T029) — the single active filter context shared by all
 * Analytics views: a date range plus an optional cross-filter "focus" set by clicking
 * a chart segment. All tabs read this one filter so brushing one chart updates the rest.
 */

export interface Focus {
  dimension: Dimension;
  key: string;
}

interface FilterState {
  from: string | null;
  to: string | null;
  focus: Focus | null;
  setRange: (from: string | null, to: string | null) => void;
  setFocus: (focus: Focus | null) => void;
  clear: () => void;
}

export const useAnalyticsFilterStore = create<FilterState>((set) => ({
  from: null,
  to: null,
  focus: null,
  setRange: (from, to) => set({ from, to }),
  setFocus: (focus) => set({ focus }),
  clear: () => set({ from: null, to: null, focus: null }),
}));
