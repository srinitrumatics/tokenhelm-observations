"use client";

import { useAlertStore } from "@/lib/stores/alert";
import { useRecommendationStore } from "@/lib/stores/recommendation";

const SEV_COLOR: Record<string, string> = {
  critical: "bg-rose-500/20 text-rose-300",
  high: "bg-amber-500/20 text-amber-300",
  medium: "bg-sky-500/20 text-sky-300",
  low: "bg-slate-700/40 text-slate-300",
};

/**
 * NotificationCenter (T053) — at-a-glance counts of active alerts and open
 * recommendations. Lives in the context panel header.
 */
export function NotificationCenter() {
  const alerts = useAlertStore((s) => s.alerts);
  // Select stable references and derive here — calling s.visible() inside the selector
  // returns a fresh array every read, which breaks useSyncExternalStore caching.
  const recommendations = useRecommendationStore((s) => s.recommendations);
  const dismissed = useRecommendationStore((s) => s.dismissed);
  const recCount = recommendations.filter((r) => !dismissed.includes(r.recommendation_id)).length;
  const active = alerts.filter((a) => a.status === "active").length;
  const critical = alerts.filter((a) => a.severity === "critical" && a.status !== "resolved").length;
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <span className={`rounded px-1.5 py-0.5 ${critical ? SEV_COLOR.critical : "bg-slate-800 text-slate-400"}`}>
        {active} active
      </span>
      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-400">{recCount} recs</span>
    </div>
  );
}

export { SEV_COLOR };
