"use client";

import { useRuntimeStore } from "@/lib/stores/runtime";

/**
 * Cost summary — reconciled totals from the server snapshot (computeSummary), so the
 * figures match the platform analytics exactly (FR-007 / SC-010).
 */
export function CostSummary() {
  const cost = useRuntimeStore((s) => s.costSummary);
  const entries = cost ? Object.entries(cost.costByCurrency) : [];
  return (
    <section className="grid grid-cols-3 gap-3">
      <Kpi label="Calls" value={cost ? cost.callCount.toLocaleString() : "—"} />
      <Kpi label="Tokens" value={cost ? cost.totalTokens.toLocaleString() : "—"} />
      <Kpi
        label="Cost"
        value={
          entries.length === 0
            ? "0"
            : entries.map(([cur, val]) => `${val} ${cur}`).join(" · ")
        }
      />
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-slate-800 bg-slate-900/40 px-3 py-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 truncate text-lg font-semibold tabular-nums text-slate-100">{value}</div>
    </div>
  );
}
