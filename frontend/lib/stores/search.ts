"use client";

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { SearchResult } from "@/lib/analytics/search";

/**
 * searchStore (T041) — backs the global command palette. `run()` queries the existing
 * /api/search (which reuses lib/analytics/search — no new aggregation). Recents persist.
 */
interface SearchState {
  open: boolean;
  query: string;
  results: SearchResult[];
  loading: boolean;
  recents: string[];
  openPalette: () => void;
  closePalette: () => void;
  toggle: () => void;
  setQuery: (q: string) => void;
  run: () => Promise<void>;
  pushRecent: (q: string) => void;
}

const noopStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const safeStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage,
);

export const useSearchStore = create<SearchState>()(
  persist(
    (set, get) => ({
      open: false,
      query: "",
      results: [],
      loading: false,
      recents: [],
      openPalette: () => set({ open: true }),
      closePalette: () => set({ open: false }),
      toggle: () => set({ open: !get().open }),
      setQuery: (query) => set({ query }),
      run: async () => {
        const q = get().query.trim();
        if (!q) {
          set({ results: [] });
          return;
        }
        set({ loading: true });
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=20`, { cache: "no-store" });
          const data = res.ok ? await res.json() : { results: [] };
          set({ results: data.results ?? [] });
        } catch {
          set({ results: [] });
        } finally {
          set({ loading: false });
        }
      },
      pushRecent: (q) => {
        const trimmed = q.trim();
        if (!trimmed) return;
        const recents = [trimmed, ...get().recents.filter((r) => r !== trimmed)].slice(0, 8);
        set({ recents });
      },
    }),
    { name: "runtime-os-search", storage: safeStorage, partialize: (s) => ({ recents: s.recents }) },
  ),
);
