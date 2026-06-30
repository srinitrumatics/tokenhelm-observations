"use client";

import { create } from "zustand";
import type { ObservationEvent } from "@/lib/observation/event";
import type { RuntimeActivity, RuntimeCostSummary } from "@/lib/runtime/types";

/**
 * runtimeStore — live feed buffer + connection state + the latest reconciled
 * snapshot (contracts/stores.md). The cost summary always comes from the server
 * snapshot (GET /api/runtime → computeSummary), so it reconciles exactly; the live
 * buffer drives the immediate visual feed. Bounded ring buffer keeps the DOM light.
 */

export type ConnStatus = "idle" | "connecting" | "connected" | "reconnecting";

const MAX_BUFFER = 500;

interface RuntimeState {
  status: ConnStatus;
  buffer: ObservationEvent[]; // newest first
  seen: Set<string>; // event_id de-dupe across reconnects
  activity: RuntimeActivity | null;
  costSummary: RuntimeCostSummary | null;
  liveAvailable: boolean;
  source: string | null;
  setStatus: (status: ConnStatus) => void;
  ingest: (event: ObservationEvent) => void;
  reset: () => void;
  loadSnapshot: (windowMinutes?: number) => Promise<void>;
}

export const useRuntimeStore = create<RuntimeState>((set, get) => ({
  status: "idle",
  buffer: [],
  seen: new Set<string>(),
  activity: null,
  costSummary: null,
  liveAvailable: true,
  source: null,

  setStatus: (status) => set({ status }),

  ingest: (event) => {
    const { seen, buffer } = get();
    if (seen.has(event.event_id)) return;
    seen.add(event.event_id);
    const next = [event, ...buffer].slice(0, MAX_BUFFER);
    set({ buffer: next });
  },

  reset: () => set({ buffer: [], seen: new Set<string>() }),

  loadSnapshot: async (windowMinutes?: number) => {
    const qs = windowMinutes ? `?window=${windowMinutes}` : "";
    const res = await fetch(`/api/runtime${qs}`, { cache: "no-store" });
    if (!res.ok) {
      set({ liveAvailable: false });
      return;
    }
    const data = await res.json();
    set({
      activity: data.activity ?? null,
      costSummary: data.costSummary ?? null,
      liveAvailable: data.meta?.liveAvailable ?? true,
      source: data.meta?.source ?? null,
    });
  },
}));
