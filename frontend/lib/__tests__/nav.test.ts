import { describe, it, expect } from "vitest";
import { hrefFor, type EntityKind } from "@/lib/nav";

/**
 * US5 — navigation (T039). lib/nav builds a valid deep link for every entity kind
 * (everything clickable, FR-015), and the workflow→…→event chain is short (≤3 hops).
 */

const KINDS: EntityKind[] = ["workflow", "agent", "prompt", "session", "model", "provider", "event"];

describe("lib/nav", () => {
  it("builds a non-empty deep link for every entity kind", () => {
    for (const kind of KINDS) {
      const href = hrefFor(kind, "abc/def 1");
      expect(href.startsWith("/")).toBe(true);
      // The id is URL-encoded into the link.
      expect(href).toContain(encodeURIComponent("abc/def 1"));
    }
  });

  it("routes entities into the five workspaces (no old standalone routes)", () => {
    expect(hrefFor("workflow", "w")).toMatch(/^\/replay\?/);
    expect(hrefFor("session", "s")).toMatch(/^\/replay\?/);
    expect(hrefFor("agent", "a")).toMatch(/^\/explorer\?/);
    expect(hrefFor("prompt", "p")).toMatch(/^\/analytics\?/);
    expect(hrefFor("model", "m")).toMatch(/^\/analytics\?/);
  });

  it("reaches an event from a workflow in ≤ 3 hops (workflow → replay → event)", () => {
    // hop 1: workflow link → Replay; hop 2: a timeline node → inspector (the event).
    const toReplay = hrefFor("workflow", "wf-alpha");
    expect(toReplay).toContain("type=workflow");
    expect(hrefFor("event", "e1")).toContain("e1");
  });
});
