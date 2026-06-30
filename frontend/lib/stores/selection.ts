"use client";

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { ObservationEvent } from "@/lib/observation/event";

/**
 * selectionStore — cross-workspace selection + the universal inspector target
 * (contracts/stores.md). Pinned ids persist so context survives workspace switches
 * (FR-016). The inspector target is transient UI state, not persisted.
 */

export interface InspectorTarget {
  event: ObservationEvent;
  replayPosition?: number;
  entityContext?: { kind: string; key: string };
}

interface SelectionState {
  activeWorkflowId?: string;
  activeSessionId?: string;
  pinnedWorkflowId?: string;
  pinnedSessionId?: string;
  inspector?: InspectorTarget;
  setActiveWorkflow: (id?: string) => void;
  setActiveSession: (id?: string) => void;
  pinWorkflow: (id?: string) => void;
  pinSession: (id?: string) => void;
  openInspector: (target: InspectorTarget) => void;
  closeInspector: () => void;
}

const noopStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const safeStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage,
);

export const useSelectionStore = create<SelectionState>()(
  persist(
    (set) => ({
      setActiveWorkflow: (activeWorkflowId) => set({ activeWorkflowId }),
      setActiveSession: (activeSessionId) => set({ activeSessionId }),
      pinWorkflow: (pinnedWorkflowId) => set({ pinnedWorkflowId }),
      pinSession: (pinnedSessionId) => set({ pinnedSessionId }),
      openInspector: (inspector) => set({ inspector }),
      closeInspector: () => set({ inspector: undefined }),
    }),
    {
      name: "runtime-os-selection",
      storage: safeStorage,
      // Only the pinned ids are durable; transient selection/inspector are not.
      partialize: (s) => ({ pinnedWorkflowId: s.pinnedWorkflowId, pinnedSessionId: s.pinnedSessionId }),
    },
  ),
);
