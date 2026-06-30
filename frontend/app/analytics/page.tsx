"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useObservations } from "@/lib/useObservations";
import { useAnalyticsFilterStore } from "@/lib/stores/analytics-filter";
import {
  DIMENSIONS,
  buildAnalyticsView,
  applyRange,
  applyFocus,
  type Dimension,
  type GroupPoint,
} from "@/lib/analytics-view";
import { TreemapChart, BarChartView, AreaChartView, type ChartDatum } from "@/components/analytics/charts";
import { SunburstChart } from "@/components/analytics/nivo-charts";
import { ExportButton } from "@/components/analytics/ExportButton";
import { hrefFor, type EntityKind } from "@/lib/nav";

/**
 * Analytics Workspace (US2) — dimension tabs rendered as interactive charts over the
 * same lib/analytics the platform uses, so every total reconciles exactly (FR-007).
 * Clicking a segment cross-filters all tabs (FR-006); rows deep-link to entities (FR-015).
 */
export default function AnalyticsPage() {
  const { data, loading, error } = useObservations();
  const [tab, setTab] = useState<Dimension>("overview");
  const { from, to, focus, setRange, setFocus, clear } = useAnalyticsFilterStore();

  const allEvents = data?.events ?? [];
  const filtered = useMemo(
    () => applyFocus(applyRange(allEvents, from, to), focus),
    [allEvents, from, to, focus],
  );
  const view = useMemo(() => buildAnalyticsView(tab, filtered), [tab, filtered]);

  const datums: ChartDatum[] = view.groups
    .map((g) => ({ name: g.key, value: Number(g.cost), tokens: g.totalTokens }))
    .filter((d) => d.value > 0 || view.chart === "bar")
    .slice(0, 30);

  const onSelect = (key: string) => setFocus({ dimension: tab, key });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-slate-100">Analytics</h1>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={from ?? ""}
            onChange={(e) => setRange(e.target.value || null, to)}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1"
            aria-label="From date"
          />
          <span className="text-slate-600">→</span>
          <input
            type="date"
            value={to ?? ""}
            onChange={(e) => setRange(from, e.target.value || null)}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1"
            aria-label="To date"
          />
          <ExportButton events={filtered} />
        </div>
      </div>

      <nav aria-label="Analytics dimensions" className="flex flex-wrap gap-1 border-b border-slate-800 pb-2 text-sm">
        {DIMENSIONS.map((d) => (
          <button
            key={d}
            onClick={() => setTab(d)}
            aria-current={tab === d ? "page" : undefined}
            className={`rounded px-3 py-1 capitalize ${
              tab === d ? "bg-slate-800 text-slate-100" : "text-slate-400 hover:text-slate-100"
            }`}
          >
            {d}
          </button>
        ))}
      </nav>

      {focus && (
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded bg-sky-500/10 px-2 py-1 text-sky-300">
            Focused: {focus.dimension} = {focus.key}
          </span>
          <button onClick={clear} className="text-slate-400 hover:text-slate-100">
            clear ✕
          </button>
        </div>
      )}

      {loading && <p className="text-sm text-slate-500">Loading…</p>}
      {error && <p className="text-sm text-rose-400">{error}</p>}

      {!loading && !error && (
        <>
          <ReconciledTotals
            cost={view.global}
            tokens={view.globalTokens}
            calls={view.globalCalls}
          />

          <figure
            role="group"
            aria-label={`${tab} chart. The data table below lists the same values.`}
            className="rounded border border-slate-800 bg-slate-900/30 p-3"
          >
            {view.chart === "area" && (
              <AreaChartView
                data={(view.timeline ?? []).map((t) => ({
                  bucket: t.bucket,
                  cost: Number(t.cost),
                  totalTokens: t.totalTokens,
                }))}
              />
            )}
            {view.chart === "treemap" && <TreemapChart data={datums} onSelect={onSelect} />}
            {view.chart === "bar" && <BarChartView data={datums} onSelect={onSelect} />}
            {view.chart === "sunburst" && (
              <SunburstChart
                data={{ name: tab, children: datums.map((d) => ({ name: d.name, value: d.value })) }}
              />
            )}
          </figure>

          <GroupTable groups={view.groups} unattributed={view.unattributed} onSelect={onSelect} />
        </>
      )}
    </div>
  );
}

function ReconciledTotals({
  cost,
  tokens,
  calls,
}: {
  cost: Record<string, string>;
  tokens: number;
  calls: number;
}) {
  const costStr = Object.entries(cost).map(([c, v]) => `${v} ${c}`).join(" · ") || "0";
  return (
    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
      <span>Calls: <b className="text-slate-200">{calls.toLocaleString()}</b></span>
      <span>Tokens: <b className="text-slate-200">{tokens.toLocaleString()}</b></span>
      <span>Cost: <b className="text-emerald-300">{costStr}</b></span>
    </div>
  );
}

function GroupTable({
  groups,
  unattributed,
  onSelect,
}: {
  groups: GroupPoint[];
  unattributed: GroupPoint | null;
  onSelect: (k: string) => void;
}) {
  const rows = [...groups, ...(unattributed ? [unattributed] : [])].slice(0, 50);
  if (rows.length === 0) return null;
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">Reconciled per-group totals — the text equivalent of the chart above.</caption>
      <thead>
        <tr className="border-b border-slate-800 text-left text-slate-500">
          <th className="py-1">Key</th>
          <th className="py-1 text-right">Calls</th>
          <th className="py-1 text-right">Tokens</th>
          <th className="py-1 text-right">Cost</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((g) => (
          <tr key={g.key} className="border-b border-slate-800/60 hover:bg-slate-800/40">
            <td className="py-1">
              {g.entityKind ? (
                <Link href={hrefFor(g.entityKind as EntityKind, g.key)} className="text-sky-300 hover:underline">
                  {g.key}
                </Link>
              ) : (
                <button onClick={() => onSelect(g.key)} className="text-slate-300">
                  {g.key}
                </button>
              )}
            </td>
            <td className="py-1 text-right tabular-nums text-slate-400">{g.calls.toLocaleString()}</td>
            <td className="py-1 text-right tabular-nums text-slate-400">{g.totalTokens.toLocaleString()}</td>
            <td className="py-1 text-right tabular-nums text-emerald-300">{g.cost}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
