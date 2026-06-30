import Decimal from "decimal.js";
import { isPriced, UNKNOWN, type ObservationEvent } from "@/lib/observation/event";
import type { EntityKind } from "@/lib/nav";

/**
 * Graph builders (US4) — pure projections of events → nodes + edges. Each view relates
 * two entity layers by co-occurrence in events; node and edge metrics aggregate the
 * contributing events (cost summed decimal-precise from priced events). No new
 * authoritative aggregate — these are derived, reconstructable views (FR-004).
 */

export type GraphView = "workflow" | "agent" | "prompt" | "session" | "model";

export interface GraphNodeMetrics {
  callCount: number;
  cost: string;
  totalTokens: number;
  avgLatencyMs: number;
}
export interface GraphNode {
  id: string;
  kind: EntityKind;
  key: string;
  label: string;
  metrics: GraphNodeMetrics;
}
export interface GraphEdgeMetric {
  count: number;
  cost: string;
  avgLatencyMs: number;
}
export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  metric: GraphEdgeMetric;
}
export interface GraphModel {
  view: GraphView;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

type KeyFn = (e: ObservationEvent) => string | null;

interface NodeAcc {
  kind: EntityKind;
  key: string;
  calls: number;
  cost: Decimal;
  tokens: number;
  latency: number;
}
interface EdgeAcc {
  source: string;
  target: string;
  count: number;
  cost: Decimal;
  latency: number;
}

const nodeId = (kind: EntityKind, key: string) => `${kind}:${key}`;
const clean = (v: string | null): string | null => (v && v !== UNKNOWN ? v : null);

/** Build a two-layer co-occurrence graph (the shared shape behind every view). */
function buildBipartite(
  events: ObservationEvent[],
  view: GraphView,
  leftOf: KeyFn,
  rightOf: KeyFn,
  leftKind: EntityKind,
  rightKind: EntityKind,
  relation: string,
): GraphModel {
  const nodes = new Map<string, NodeAcc>();
  const edges = new Map<string, EdgeAcc>();

  const touchNode = (kind: EntityKind, key: string, e: ObservationEvent) => {
    const id = nodeId(kind, key);
    let n = nodes.get(id);
    if (!n) {
      n = { kind, key, calls: 0, cost: new Decimal(0), tokens: 0, latency: 0 };
      nodes.set(id, n);
    }
    n.calls++;
    if (isPriced(e)) n.cost = n.cost.plus(new Decimal(e.cost));
    n.tokens += e.total_tokens;
    n.latency += e.latency_ms;
  };

  for (const e of events) {
    const l = clean(leftOf(e));
    const r = clean(rightOf(e));
    if (l) touchNode(leftKind, l, e);
    if (r) touchNode(rightKind, r, e);
    if (l && r) {
      const source = nodeId(leftKind, l);
      const target = nodeId(rightKind, r);
      if (source === target) continue; // no self-loops (e.g., agent == parent)
      const id = `${source}->${target}`;
      let edge = edges.get(id);
      if (!edge) {
        edge = { source, target, count: 0, cost: new Decimal(0), latency: 0 };
        edges.set(id, edge);
      }
      edge.count++;
      if (isPriced(e)) edge.cost = edge.cost.plus(new Decimal(e.cost));
      edge.latency += e.latency_ms;
    }
  }

  return {
    view,
    nodes: [...nodes.values()].map((n) => ({
      id: nodeId(n.kind, n.key),
      kind: n.kind,
      key: n.key,
      label: n.key,
      metrics: {
        callCount: n.calls,
        cost: n.cost.toString(),
        totalTokens: n.tokens,
        avgLatencyMs: n.calls > 0 ? n.latency / n.calls : 0,
      },
    })),
    edges: [...edges.entries()].map(([id, ed]) => ({
      id,
      source: ed.source,
      target: ed.target,
      relation,
      metric: { count: ed.count, cost: ed.cost.toString(), avgLatencyMs: ed.count > 0 ? ed.latency / ed.count : 0 },
    })),
  };
}

export function buildWorkflowGraph(events: ObservationEvent[]): GraphModel {
  return buildBipartite(events, "workflow", (e) => e.workflow_id, (e) => e.agent, "workflow", "agent", "runs");
}
export function buildAgentGraph(events: ObservationEvent[]): GraphModel {
  return buildBipartite(events, "agent", (e) => e.parent_agent, (e) => e.agent, "agent", "agent", "delegates-to");
}
export function buildPromptGraph(events: ObservationEvent[]): GraphModel {
  return buildBipartite(events, "prompt", (e) => e.prompt, (e) => e.model, "prompt", "model", "calls");
}
export function buildSessionGraph(events: ObservationEvent[]): GraphModel {
  return buildBipartite(events, "session", (e) => e.session_id, (e) => e.workflow_id, "session", "workflow", "contains");
}
export function buildModelGraph(events: ObservationEvent[]): GraphModel {
  return buildBipartite(events, "model", (e) => e.provider, (e) => e.model, "provider", "model", "serves");
}

const BUILDERS: Record<GraphView, (e: ObservationEvent[]) => GraphModel> = {
  workflow: buildWorkflowGraph,
  agent: buildAgentGraph,
  prompt: buildPromptGraph,
  session: buildSessionGraph,
  model: buildModelGraph,
};

export const GRAPH_VIEWS: GraphView[] = ["workflow", "agent", "prompt", "session", "model"];

export function buildGraph(view: GraphView, events: ObservationEvent[]): GraphModel {
  return BUILDERS[view](events);
}
