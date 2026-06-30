import type { OverviewSummary } from "@/lib/analytics/overview";

/**
 * Derived runtime view-models (data-model.md). Nothing here is persisted — every
 * value is a pure projection of the immutable ObservationEvent stream. Cost/token
 * figures originate from lib/analytics so they reconcile exactly (FR-007).
 */

export type ActiveKind = "workflow" | "agent" | "session" | "model";

export interface ActiveEntity {
  kind: ActiveKind;
  key: string;
  lastActivity: string; // ISO timestamp of the most recent event for this entity
  callCount: number;
  cost: string; // dominant-currency decimal string (from priced events)
  status: "active" | "idle";
}

export interface RuntimeActivity {
  windowMinutes: number;
  now: string; // evaluation time = max event timestamp in the set
  runningWorkflows: ActiveEntity[];
  activeAgents: ActiveEntity[];
  activeSessions: ActiveEntity[];
  currentModels: ActiveEntity[];
}

export interface RuntimeCostSummary {
  costByCurrency: OverviewSummary["costByCurrency"];
  totalTokens: number;
  callCount: number;
}

export interface RuntimeSnapshot {
  activity: RuntimeActivity;
  costSummary: RuntimeCostSummary;
  meta: { source: string; liveAvailable: boolean };
}
