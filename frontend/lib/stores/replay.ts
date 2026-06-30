"use client";

import { create } from "zustand";
import type { ObservationEvent } from "@/lib/observation/event";
import type { RuntimeCostSummary } from "@/lib/runtime/types";
import {
  selectEvents,
  toTimeline,
  runningTotals,
  clampPosition,
  type ReplaySelection,
  type TimelineNode,
} from "@/lib/replay/engine";

/**
 * replayStore (T034) — deterministic transport over a selected event range
 * (contracts/stores.md). `events` is always the canonical-sorted selection; the same
 * selection loaded twice yields identical order and identical end totals (SC-002).
 * The play timer lives in the component; the store only mutates position/playing/speed.
 */
interface ReplayState {
  selection: ReplaySelection | null;
  events: ObservationEvent[];
  position: number; // -1..events.length-1
  playing: boolean;
  speed: number;
  load: (selection: ReplaySelection, events: ObservationEvent[]) => void;
  play: () => void;
  pause: () => void;
  step: (n: 1 | -1) => void;
  jump: (index: number) => void;
  setSpeed: (s: number) => void;
  // selectors
  current: () => ObservationEvent | null;
  totals: () => RuntimeCostSummary;
  timeline: () => TimelineNode[];
}

export const useReplayStore = create<ReplayState>((set, get) => ({
  selection: null,
  events: [],
  position: -1,
  playing: false,
  speed: 1,

  load: (selection, events) =>
    set({ selection, events: selectEvents(events, selection), position: -1, playing: false }),

  play: () => {
    if (get().events.length > 0) set({ playing: true });
  },
  pause: () => set({ playing: false }),

  step: (n) => {
    const { position, events } = get();
    const next = clampPosition(position + n, events.length);
    // Stop at the end.
    set({ position: next, playing: next >= events.length - 1 ? false : get().playing });
  },

  jump: (index) => set({ position: clampPosition(index, get().events.length) }),
  setSpeed: (s) => set({ speed: Math.max(0.25, s) }),

  current: () => {
    const { events, position } = get();
    return position >= 0 ? (events[position] ?? null) : null;
  },
  totals: () => runningTotals(get().events, get().position),
  timeline: () => toTimeline(get().events),
}));
