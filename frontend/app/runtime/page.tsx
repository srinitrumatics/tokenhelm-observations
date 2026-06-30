"use client";

import { useEffect } from "react";
import { useRuntimeStore } from "@/lib/stores/runtime";
import { useSettingsStore } from "@/lib/stores/settings";
import { useLiveEvents } from "@/lib/live/useLiveEvents";
import { RuntimeHeader } from "@/components/runtime/RuntimeHeader";
import { LiveEventFeed } from "@/components/runtime/LiveEventFeed";
import { ActivePanel } from "@/components/runtime/ActivePanel";
import { CostSummary } from "@/components/runtime/CostSummary";

/**
 * Runtime Workspace (US1) — live monitoring. Loads a reconciled snapshot, then opens
 * the SSE stream when the source supports it (JSONL). A periodic snapshot refresh
 * keeps the active lists + cost summary fresh for both live and snapshot-only sources.
 */
export default function RuntimePage() {
  const windowMinutes = useSettingsStore((s) => s.activeWindowMinutes);
  const liveAvailable = useRuntimeStore((s) => s.liveAvailable);
  const activity = useRuntimeStore((s) => s.activity);
  const loadSnapshot = useRuntimeStore((s) => s.loadSnapshot);

  useEffect(() => {
    void loadSnapshot(windowMinutes);
    const id = setInterval(() => void loadSnapshot(windowMinutes), 10_000);
    return () => clearInterval(id);
  }, [windowMinutes, loadSnapshot]);

  // Only connect SSE when the active source can stream (JSONL).
  useLiveEvents(liveAvailable);

  return (
    <div className="space-y-4">
      <RuntimeHeader />
      <CostSummary />
      <div className="grid gap-4 lg:grid-cols-2">
        <LiveEventFeed />
        <ActivePanel title="Running workflows" entities={activity?.runningWorkflows ?? []} />
        <ActivePanel title="Active agents" entities={activity?.activeAgents ?? []} />
        <ActivePanel title="Active sessions" entities={activity?.activeSessions ?? []} />
        <ActivePanel title="Current models" entities={activity?.currentModels ?? []} />
      </div>
    </div>
  );
}
