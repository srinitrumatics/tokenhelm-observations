import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeAll } from "@/lib/observation/normalize";
import { exportView, toCsv } from "@/lib/analytics/export";
import { computeModelAnalytics } from "@/lib/analytics/models";

/**
 * US2 — Export (T025). The Analytics export reuses the platform's export logic; this
 * pins the table shape (columns + rows) and the CSV header so the UI export is honest.
 */

const FIXTURE = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures",
  "reconcile-events.jsonl",
);

const events = normalizeAll(
  readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)),
).events;

describe("analytics export", () => {
  it("emits the model view with stable columns and one row per model", () => {
    const table = exportView(events, "models");
    expect(table.view).toBe("models");
    expect(table.columns).toEqual([
      "model",
      "calls",
      "cost",
      "totalTokens",
      "avgLatencyMs",
      "successRate",
      "failureRate",
      "providers",
    ]);
    expect(table.rows.length).toBe(computeModelAnalytics(events).models.length);
  });

  it("CSV starts with the header row", () => {
    const csv = toCsv(exportView(events, "prompts"));
    const header = csv.split(/\r?\n/)[0];
    expect(header).toBe("prompt,attributed,calls,cost,totalTokens,avgTokensPerCall,avgLatencyMs");
  });

  it("preserves cost as a decimal string (never a float)", () => {
    const table = exportView(events, "models");
    for (const row of table.rows) {
      expect(typeof row.cost).toBe("string");
    }
  });
});
