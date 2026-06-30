"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/**
 * Nivo presentation wrappers (T027) for the chart types recharts lacks — sunburst,
 * heatmap, sankey. Lazily loaded with ssr:false (nivo renders client-side only) so
 * they never bloat the server bundle or the Runtime first-load. Pure presentation:
 * they bind to numbers already computed by lib/analytics.
 *
 * Each dynamic component is cast to the minimal prop shape we pass; nivo's heavy
 * generics are intentionally not surfaced here.
 */

const FixedBox = ({ children }: { children: React.ReactNode }) => (
  <div style={{ height: 320 }}>{children}</div>
);
const Empty = () => (
  <div className="flex h-64 items-center justify-center rounded border border-slate-800 bg-slate-900/40 text-xs text-slate-600">
    No data in the current view.
  </div>
);

const NIVO_THEME = {
  text: { fill: "#94a3b8" },
  tooltip: { container: { background: "#0f172a", color: "#e2e8f0", fontSize: 12 } },
};

// --- Sunburst --------------------------------------------------------------
export interface SunburstNode {
  name: string;
  children: { name: string; value: number }[];
}

const ResponsiveSunburst = dynamic(
  () =>
    import("@nivo/sunburst").then(
      (m) => m.ResponsiveSunburst as unknown as ComponentType<Record<string, unknown>>,
    ),
  { ssr: false },
);

export function SunburstChart({ data }: { data: SunburstNode }) {
  if (!data.children.length) return <Empty />;
  return (
    <FixedBox>
      <ResponsiveSunburst
        data={data}
        id="name"
        value="value"
        cornerRadius={2}
        borderColor="#0f172a"
        colors={{ scheme: "set2" }}
        theme={NIVO_THEME}
      />
    </FixedBox>
  );
}

// --- Heatmap ---------------------------------------------------------------
export interface HeatRow {
  id: string;
  data: { x: string; y: number }[];
}

const ResponsiveHeatMap = dynamic(
  () =>
    import("@nivo/heatmap").then(
      (m) => m.ResponsiveHeatMap as unknown as ComponentType<Record<string, unknown>>,
    ),
  { ssr: false },
);

export function HeatmapChart({ data }: { data: HeatRow[] }) {
  if (data.length === 0) return <Empty />;
  return (
    <FixedBox>
      <ResponsiveHeatMap
        data={data}
        margin={{ top: 40, right: 40, bottom: 40, left: 80 }}
        colors={{ type: "sequential", scheme: "greens" }}
        theme={NIVO_THEME}
      />
    </FixedBox>
  );
}

// --- Sankey ----------------------------------------------------------------
export interface SankeyData {
  nodes: { id: string }[];
  links: { source: string; target: string; value: number }[];
}

const ResponsiveSankey = dynamic(
  () =>
    import("@nivo/sankey").then(
      (m) => m.ResponsiveSankey as unknown as ComponentType<Record<string, unknown>>,
    ),
  { ssr: false },
);

export function SankeyChart({ data }: { data: SankeyData }) {
  if (data.nodes.length === 0) return <Empty />;
  return (
    <FixedBox>
      <ResponsiveSankey
        data={data}
        margin={{ top: 16, right: 16, bottom: 16, left: 16 }}
        colors={{ scheme: "set2" }}
        theme={NIVO_THEME}
      />
    </FixedBox>
  );
}
