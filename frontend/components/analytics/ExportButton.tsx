"use client";

import { useState } from "react";
import type { ObservationEvent } from "@/lib/observation/event";
import { exportView, toCsv, EXPORT_VIEWS, type ExportView } from "@/lib/analytics/export";

/**
 * Export (T031 / FR-023) — emits the current filtered view as CSV, reusing the
 * platform's existing export logic (no new aggregation). JSON is the same ExportTable.
 */
export function ExportButton({ events }: { events: ObservationEvent[] }) {
  const [view, setView] = useState<ExportView>("prompts");

  const download = (kind: "csv" | "json") => {
    const table = exportView(events, view);
    const body = kind === "csv" ? toCsv(table) : JSON.stringify(table, null, 2);
    const blob = new Blob([body], { type: kind === "csv" ? "text/csv" : "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${view}.${kind}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex items-center gap-2">
      <select
        value={view}
        onChange={(e) => setView(e.target.value as ExportView)}
        className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
        aria-label="Export view"
      >
        {EXPORT_VIEWS.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
      <button
        onClick={() => download("csv")}
        className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:text-slate-100"
      >
        Export CSV
      </button>
      <button
        onClick={() => download("json")}
        className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:text-slate-100"
      >
        JSON
      </button>
    </div>
  );
}
