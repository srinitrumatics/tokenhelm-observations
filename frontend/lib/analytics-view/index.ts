import type { ObservationEvent } from "@/lib/observation/event";
import {
  computeOverview,
  filterByRange,
  type CostByCurrency,
  type TrendPoint,
} from "@/lib/analytics/overview";
import { computePromptLeaderboard } from "@/lib/analytics/prompts";
import { computeAgentLeaderboard } from "@/lib/analytics/agents";
import { computeWorkflowLeaderboard } from "@/lib/analytics/workflows";
import { computeSessionExplorer } from "@/lib/analytics/sessions";
import { computeModelAnalytics } from "@/lib/analytics/models";

/**
 * AnalyticsView adapters (US2) — bind an existing lib/analytics result to a uniform,
 * chart-ready shape. They introduce NO new aggregation: `groups` + `unattributed`
 * always partition the same population the analytics module produced, so the totals
 * reconcile EXACTLY with the engine of record (FR-007 / SC-010). Charts are pure
 * presentation downstream.
 */

export type Dimension =
  | "overview"
  | "cost"
  | "prompt"
  | "agent"
  | "workflow"
  | "session"
  | "model"
  | "provider";

export type ChartKind = "area" | "treemap" | "bar" | "sunburst";

/** Normalized group — every dimension reduces to this for charting + reconciliation. */
export interface GroupPoint {
  key: string;
  cost: string; // dominant-currency decimal string (from lib/analytics)
  totalTokens: number;
  calls: number;
  entityKind: "workflow" | "agent" | "prompt" | "session" | "model" | "provider" | null;
}

export interface AnalyticsView {
  dimension: Dimension;
  chart: ChartKind;
  groups: GroupPoint[];
  unattributed: GroupPoint | null;
  global: CostByCurrency;
  globalTokens: number;
  globalCalls: number;
  timeline?: TrendPoint[]; // overview only
}

export const DIMENSIONS: Dimension[] = [
  "overview",
  "cost",
  "prompt",
  "agent",
  "workflow",
  "session",
  "model",
  "provider",
];

const CHART_FOR: Record<Dimension, ChartKind> = {
  overview: "area",
  cost: "treemap",
  prompt: "bar",
  agent: "sunburst",
  workflow: "bar",
  session: "bar",
  model: "treemap",
  provider: "bar",
};

export function applyRange(
  events: ObservationEvent[],
  from: string | null,
  to: string | null,
): ObservationEvent[] {
  return filterByRange(events, from, to);
}

export function buildAnalyticsView(dimension: Dimension, events: ObservationEvent[]): AnalyticsView {
  const chart = CHART_FOR[dimension];
  switch (dimension) {
    case "overview":
    case "cost": {
      const ov = computeOverview(events);
      const groups: GroupPoint[] = ov.byModel.map((g) => ({
        key: g.key,
        cost: g.cost,
        totalTokens: g.totalTokens,
        calls: g.callCount,
        entityKind: "model",
      }));
      return {
        dimension,
        chart,
        groups,
        unattributed: null, // every event has a model
        global: ov.summary.costByCurrency,
        globalTokens: ov.summary.totalTokens,
        globalCalls: ov.summary.callCount,
        timeline: dimension === "overview" ? ov.costByDay : undefined,
      };
    }
    case "prompt": {
      const lb = computePromptLeaderboard(events);
      return {
        dimension,
        chart,
        groups: lb.prompts.map((p) => ({
          key: p.key,
          cost: p.cost,
          totalTokens: p.totalTokens,
          calls: p.calls,
          entityKind: "prompt",
        })),
        unattributed: lb.unattributed
          ? {
              key: lb.unattributed.key,
              cost: lb.unattributed.cost,
              totalTokens: lb.unattributed.totalTokens,
              calls: lb.unattributed.calls,
              entityKind: null,
            }
          : null,
        global: lb.globalCost,
        globalTokens: lb.globalTokens,
        globalCalls: lb.globalCalls,
      };
    }
    case "agent": {
      const lb = computeAgentLeaderboard(events);
      return {
        dimension,
        chart,
        groups: lb.agents.map((a) => ({
          key: a.key,
          cost: a.cost, // own cost — partitions to global with unattributed
          totalTokens: a.totalTokens,
          calls: a.calls,
          entityKind: "agent",
        })),
        unattributed: lb.unattributed
          ? {
              key: lb.unattributed.key,
              cost: lb.unattributed.cost,
              totalTokens: lb.unattributed.totalTokens,
              calls: lb.unattributed.calls,
              entityKind: null,
            }
          : null,
        global: lb.globalCost,
        globalTokens: lb.globalTokens,
        globalCalls: lb.globalCalls,
      };
    }
    case "workflow": {
      const lb = computeWorkflowLeaderboard(events);
      return {
        dimension,
        chart,
        groups: lb.workflows.map((w) => ({
          key: w.key,
          cost: w.totalCost,
          totalTokens: w.totalTokens,
          calls: w.totalCalls,
          entityKind: "workflow",
        })),
        unattributed: lb.unattributed
          ? {
              key: lb.unattributed.key,
              cost: lb.unattributed.totalCost,
              totalTokens: lb.unattributed.totalTokens,
              calls: lb.unattributed.totalCalls,
              entityKind: null,
            }
          : null,
        global: lb.globalCost,
        globalTokens: lb.globalTokens,
        globalCalls: lb.globalCalls,
      };
    }
    case "session": {
      const ex = computeSessionExplorer(events);
      return {
        dimension,
        chart,
        groups: ex.sessions.map((s) => ({
          key: s.sessionId,
          cost: s.cost,
          totalTokens: s.totalTokens,
          calls: s.eventCount,
          entityKind: "session",
        })),
        unattributed: ex.unattributed
          ? {
              key: ex.unattributed.sessionId,
              cost: ex.unattributed.cost,
              totalTokens: ex.unattributed.totalTokens,
              calls: ex.unattributed.eventCount,
              entityKind: null,
            }
          : null,
        global: ex.globalCost,
        globalTokens: ex.globalTokens,
        globalCalls: ex.globalCalls,
      };
    }
    case "model":
    case "provider": {
      const ma = computeModelAnalytics(events);
      const rows = dimension === "model" ? ma.models : ma.providers;
      return {
        dimension,
        chart,
        groups: rows.map((m) => ({
          key: m.key,
          cost: m.cost,
          totalTokens: m.totalTokens,
          calls: m.calls,
          entityKind: dimension,
        })),
        unattributed: null, // every event has a model + provider
        global: ma.globalCost,
        globalTokens: ma.globalTokens,
        globalCalls: ma.globalCalls,
      };
    }
  }
}

/** Cross-filter: keep only events matching a clicked group (FR-006). */
export function applyFocus(
  events: ObservationEvent[],
  focus: { dimension: Dimension; key: string } | null,
): ObservationEvent[] {
  if (!focus) return events;
  const { dimension, key } = focus;
  return events.filter((e) => {
    switch (dimension) {
      case "prompt":
        return e.prompt === key;
      case "agent":
        return e.agent === key;
      case "workflow":
        return e.workflow_id === key;
      case "session":
        return e.session_id === key;
      case "provider":
        return e.provider === key;
      case "overview":
      case "cost":
      case "model":
        return e.model === key;
      default:
        return true;
    }
  });
}

/** The reconciliation set: attributed groups + the unattributed bucket (if any). */
export function reconcileSet(view: AnalyticsView): Array<{ cost: string }> {
  return [...view.groups.map((g) => ({ cost: g.cost })), ...(view.unattributed ? [{ cost: view.unattributed.cost }] : [])];
}
