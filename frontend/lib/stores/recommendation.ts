"use client";

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { Recommendation } from "@/lib/analytics/recommendations";

/**
 * recommendationStore (T052) — client view of optimization recommendations (consumed
 * from the validated analytics). Dismissals are local UI state and persist; they never
 * touch ObservationEvents.
 */
interface RecommendationState {
  recommendations: Recommendation[];
  dismissed: string[];
  loading: boolean;
  load: () => Promise<void>;
  dismiss: (id: string) => void;
  visible: () => Recommendation[];
}

const noopStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const safeStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage,
);

export const useRecommendationStore = create<RecommendationState>()(
  persist(
    (set, get) => ({
      recommendations: [],
      dismissed: [],
      loading: false,
      load: async () => {
        set({ loading: true });
        try {
          const res = await fetch("/api/recommendations", { cache: "no-store" });
          const data = res.ok ? await res.json() : { recommendations: [] };
          set({ recommendations: data.recommendations ?? [] });
        } catch {
          set({ recommendations: [] });
        } finally {
          set({ loading: false });
        }
      },
      dismiss: (id) => set({ dismissed: [...new Set([...get().dismissed, id])] }),
      visible: () => get().recommendations.filter((r) => !get().dismissed.includes(r.recommendation_id)),
    }),
    { name: "runtime-os-recommendations", storage: safeStorage, partialize: (s) => ({ dismissed: s.dismissed }) },
  ),
);
