"use client";

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";

/**
 * settingsStore — user UI preferences (contracts/stores.md). Persisted to
 * localStorage; SSR-safe (storage factory returns undefined on the server, which
 * zustand's persist tolerates). `activeWindowMinutes` (default 5) feeds FR-004.
 */

export type Theme = "light" | "dark" | "system";
export type Density = "comfortable" | "compact";

interface SettingsState {
  theme: Theme;
  activeWindowMinutes: number;
  density: Density;
  setTheme: (t: Theme) => void;
  setActiveWindow: (m: number) => void;
  setDensity: (d: Density) => void;
}

const noopStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const safeStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage,
);

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "dark",
      activeWindowMinutes: 5,
      density: "comfortable",
      setTheme: (theme) => set({ theme }),
      setActiveWindow: (activeWindowMinutes) =>
        set({ activeWindowMinutes: Math.max(1, Math.round(activeWindowMinutes)) }),
      setDensity: (density) => set({ density }),
    }),
    { name: "runtime-os-settings", storage: safeStorage },
  ),
);
