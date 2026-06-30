import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import {
  buildGraph,
  buildModelGraph,
  buildAgentGraph,
  GRAPH_VIEWS,
} from "@/lib/graph/builders";

/**
 * US4 — Graph builders (T045). Pure events → nodes + edges with aggregated metrics.
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

const events = normalizeAll(
  readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)),
).events;

describe("graph builders", () => {
  it("every view builds nodes and is internally consistent (edges reference existing nodes)", () => {
    for (const view of GRAPH_VIEWS) {
      const g = buildGraph(view, events);
      expect(g.view).toBe(view);
      const ids = new Set(g.nodes.map((n) => n.id));
      for (const e of g.edges) {
        expect(ids.has(e.source)).toBe(true);
        expect(ids.has(e.target)).toBe(true);
        expect(e.source).not.toBe(e.target); // no self-loops
      }
    }
  });

  it("model graph has one node per distinct provider + model, edges provider→model", () => {
    const g = buildModelGraph(events);
    const providers = new Set(events.map((e) => e.provider));
    const models = new Set(events.map((e) => e.model));
    const providerNodes = g.nodes.filter((n) => n.kind === "provider");
    const modelNodes = g.nodes.filter((n) => n.kind === "model");
    expect(providerNodes.length).toBe(providers.size);
    expect(modelNodes.length).toBe(models.size);
    for (const e of g.edges) {
      expect(e.source.startsWith("provider:")).toBe(true);
      expect(e.target.startsWith("model:")).toBe(true);
    }
  });

  it("edge metric count equals the number of contributing events for a pair", () => {
    const g = buildModelGraph(events);
    for (const edge of g.edges) {
      const provider = edge.source.slice("provider:".length);
      const model = edge.target.slice("model:".length);
      const expected = events.filter((e) => e.provider === provider && e.model === model).length;
      expect(edge.metric.count).toBe(expected);
    }
  });

  it("agent graph has no edge when there is no parent_agent", () => {
    // The fixture's agents are roots (parent_agent null) → no delegate edges expected,
    // but all agents still appear as nodes.
    const g = buildAgentGraph(events);
    expect(g.nodes.length).toBeGreaterThan(0);
    const withParent = events.filter((e) => e.parent_agent).length;
    if (withParent === 0) expect(g.edges.length).toBe(0);
  });
});
