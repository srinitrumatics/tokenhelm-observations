"use client";

import { useEffect, useRef } from "react";
import { useRuntimeStore } from "@/lib/stores/runtime";
import type { ObservationEvent } from "@/lib/observation/event";

/**
 * useLiveEvents — opens the SSE stream (contracts/sse-events.md) and feeds the
 * runtimeStore. Native EventSource auto-reconnects (FR-003). On a `reset` frame
 * (log rotation) the buffer is cleared and the snapshot refetched. Snapshot reload
 * is debounced after ingests so the reconciled cost summary catches up without
 * hammering the server.
 */
export function useLiveEvents(enabled: boolean): void {
  const setStatus = useRuntimeStore((s) => s.setStatus);
  const ingest = useRuntimeStore((s) => s.ingest);
  const reset = useRuntimeStore((s) => s.reset);
  const loadSnapshot = useRuntimeStore((s) => s.loadSnapshot);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    setStatus("connecting");
    const es = new EventSource("/api/stream");

    const scheduleSnapshot = () => {
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(() => void loadSnapshot(), 300);
    };

    es.onopen = () => setStatus("connected");
    es.onerror = () => setStatus("reconnecting"); // EventSource retries automatically

    es.addEventListener("event", (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as ObservationEvent;
        ingest(parsed);
        scheduleSnapshot();
      } catch {
        /* ignore a malformed frame */
      }
    });

    es.addEventListener("reset", () => {
      reset();
      void loadSnapshot();
    });

    return () => {
      if (debounce.current) clearTimeout(debounce.current);
      es.close();
      setStatus("idle");
    };
  }, [enabled, setStatus, ingest, reset, loadSnapshot]);
}
