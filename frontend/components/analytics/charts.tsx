"use client";

import {
  Area,
  AreaChart as RAreaChart,
  Bar,
  BarChart as RBarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart as RLineChart,
  ResponsiveContainer,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Recharts presentation wrappers (T026). Charts are pure presentation — they bind to
 * numbers already computed by lib/analytics, so the library never affects reconciled
 * totals. `onSelect(key)` powers cross-filtering / drill-through (FR-006/FR-015).
 */

export interface ChartDatum {
  name: string;
  value: number;
  tokens?: number;
}

const COLORS = ["#34d399", "#60a5fa", "#f59e0b", "#a78bfa", "#f87171", "#22d3ee", "#fb7185", "#4ade80"];
const empty = (
  <div className="flex h-64 items-center justify-center rounded border border-slate-800 bg-slate-900/40 text-xs text-slate-600">
    No data in the current view.
  </div>
);

export function TreemapChart({ data, onSelect }: { data: ChartDatum[]; onSelect?: (k: string) => void }) {
  if (data.length === 0) return empty;
  return (
    <ResponsiveContainer width="100%" height={320}>
      <Treemap
        data={data.map((d, i) => ({ ...d, size: d.value, fill: COLORS[i % COLORS.length] }))}
        dataKey="size"
        nameKey="name"
        stroke="#0f172a"
        onClick={(n: unknown) => onSelect?.((n as { name?: string })?.name ?? "")}
      >
        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", fontSize: 12 }} />
      </Treemap>
    </ResponsiveContainer>
  );
}

export function BarChartView({ data, onSelect }: { data: ChartDatum[]; onSelect?: (k: string) => void }) {
  if (data.length === 0) return empty;
  return (
    <ResponsiveContainer width="100%" height={320}>
      <RBarChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis dataKey="name" tick={{ fill: "#64748b", fontSize: 11 }} hide={data.length > 12} />
        <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", fontSize: 12 }} />
        <Bar dataKey="value" onClick={(n: unknown) => onSelect?.((n as { name?: string })?.name ?? "")}>
          {data.map((d, i) => (
            <Cell key={d.name} fill={COLORS[i % COLORS.length]} />
          ))}
        </Bar>
      </RBarChart>
    </ResponsiveContainer>
  );
}

export function AreaChartView({ data }: { data: { bucket: string; cost: number; totalTokens: number }[] }) {
  if (data.length === 0) return empty;
  return (
    <ResponsiveContainer width="100%" height={320}>
      <RAreaChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis dataKey="bucket" tick={{ fill: "#64748b", fontSize: 11 }} />
        <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", fontSize: 12 }} />
        <Area type="monotone" dataKey="cost" stroke="#34d399" fill="#34d39933" />
      </RAreaChart>
    </ResponsiveContainer>
  );
}

export function TimelineChart({ data }: { data: { bucket: string; value: number }[] }) {
  if (data.length === 0) return empty;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <RLineChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis dataKey="bucket" tick={{ fill: "#64748b", fontSize: 11 }} />
        <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", fontSize: 12 }} />
        <Line type="monotone" dataKey="value" stroke="#60a5fa" dot={false} />
      </RLineChart>
    </ResponsiveContainer>
  );
}
