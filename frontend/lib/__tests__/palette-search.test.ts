import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { search } from "@/lib/analytics/search";
import { hrefFor, type EntityKind } from "@/lib/nav";

/**
 * US5 — command palette search (T040). The palette reuses lib/analytics/search (the
 * same logic /api/search runs) and navigates results via lib/nav. This verifies the
 * search yields ranked, cross-kind results and that every result maps to a valid
 * workspace deep link. Offline (no fetch needed — the store is a thin wrapper).
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

const events = normalizeAll(
  readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)),
).events;

describe("palette search", () => {
  it("returns results spanning multiple entity kinds for a broad query", () => {
    // The fixture's gemini model + provider should both surface for "gemini".
    const results = search(events, "gemini", 20);
    const kinds = new Set(results.map((r) => r.type));
    expect(results.length).toBeGreaterThan(0);
    expect(kinds.size).toBeGreaterThanOrEqual(2);
  });

  it("every result maps to a valid workspace deep link via lib/nav", () => {
    const results = search(events, "gemini", 20);
    for (const r of results) {
      const href = hrefFor(r.type as EntityKind, r.id);
      expect(href.startsWith("/")).toBe(true);
    }
  });

  it("empty query yields no results", () => {
    expect(search(events, "", 20)).toEqual([]);
  });
});
