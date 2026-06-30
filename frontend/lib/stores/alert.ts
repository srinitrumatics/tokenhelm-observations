"use client";

import { create } from "zustand";
import type { Alert } from "@/lib/analytics/alerts";

/**
 * alertStore (T052) — client view of operational alerts. Lifecycle transitions go
 * through the server's PATCH endpoints, which mutate ONLY the alert lifecycle overlay
 * (lib/alert-state) and never ObservationEvents (FR-014). After a transition we reload
 * so the displayed status reflects the server overlay.
 */
interface AlertState {
  alerts: Alert[];
  loading: boolean;
  load: () => Promise<void>;
  acknowledge: (id: string) => Promise<void>;
  resolve: (id: string) => Promise<void>;
}

export const useAlertStore = create<AlertState>((set, get) => ({
  alerts: [],
  loading: false,
  load: async () => {
    set({ loading: true });
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      const data = res.ok ? await res.json() : { alerts: [] };
      set({ alerts: data.alerts ?? [] });
    } catch {
      set({ alerts: [] });
    } finally {
      set({ loading: false });
    }
  },
  acknowledge: async (id) => {
    await fetch(`/api/alerts/${encodeURIComponent(id)}/acknowledge`, { method: "PATCH" });
    await get().load();
  },
  resolve: async (id) => {
    await fetch(`/api/alerts/${encodeURIComponent(id)}/resolve`, { method: "PATCH" });
    await get().load();
  },
}));
