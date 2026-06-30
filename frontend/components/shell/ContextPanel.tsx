"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAlertStore } from "@/lib/stores/alert";
import { useRecommendationStore } from "@/lib/stores/recommendation";
import { useSelectionStore } from "@/lib/stores/selection";
import { hrefFor } from "@/lib/nav";
import { NotificationCenter, SEV_COLOR } from "./NotificationCenter";

/**
 * Persistent context panel (T053/T054 / FR-013) — recommendations, alerts,
 * notifications, and pinned workflow/session, visible across every workspace. Alert
 * ack/resolve hits the lifecycle endpoints, which NEVER mutate ObservationEvents
 * (FR-014). Pinned items persist across workspace switches (FR-016).
 */
export function ContextPanel() {
  const { alerts, load: loadAlerts, acknowledge, resolve } = useAlertStore();
  const { visible, load: loadRecs, dismiss } = useRecommendationStore();
  const { pinnedWorkflowId, pinnedSessionId, pinWorkflow, pinSession } = useSelectionStore();
  const recs = visible();

  useEffect(() => {
    void loadAlerts();
    void loadRecs();
  }, [loadAlerts, loadRecs]);

  return (
    <aside className="hidden w-72 shrink-0 flex-col gap-4 overflow-auto border-l border-slate-800 bg-slate-900/40 px-3 py-4 xl:flex">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Context</span>
        <NotificationCenter />
      </div>

      {(pinnedWorkflowId || pinnedSessionId) && (
        <Section title="Pinned">
          {pinnedWorkflowId && (
            <PinRow
              href={hrefFor("workflow", pinnedWorkflowId)}
              label={`wf: ${pinnedWorkflowId}`}
              onUnpin={() => pinWorkflow(undefined)}
            />
          )}
          {pinnedSessionId && (
            <PinRow
              href={hrefFor("session", pinnedSessionId)}
              label={`session: ${pinnedSessionId}`}
              onUnpin={() => pinSession(undefined)}
            />
          )}
        </Section>
      )}

      <Section title={`Alerts (${alerts.length})`}>
        {alerts.length === 0 && <Empty>No alerts.</Empty>}
        {alerts.slice(0, 8).map((a) => (
          <div key={a.alert_id} className="rounded border border-slate-800 p-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[10px] ${SEV_COLOR[a.severity]}`}>{a.severity}</span>
              <span className="text-slate-500">{a.status}</span>
            </div>
            <div className="mt-1 truncate text-slate-300">{a.rule_id}: {a.entity_id}</div>
            <div className="truncate text-[10px] text-slate-500">{a.evidence}</div>
            {a.status !== "resolved" && (
              <div className="mt-1 flex gap-2">
                {a.status === "active" && (
                  <button onClick={() => acknowledge(a.alert_id)} className="text-sky-300 hover:underline">
                    ack
                  </button>
                )}
                <button onClick={() => resolve(a.alert_id)} className="text-emerald-300 hover:underline">
                  resolve
                </button>
              </div>
            )}
          </div>
        ))}
      </Section>

      <Section title={`Recommendations (${recs.length})`}>
        {recs.length === 0 && <Empty>No recommendations.</Empty>}
        {recs.slice(0, 8).map((r) => (
          <div key={r.recommendation_id} className="rounded border border-slate-800 p-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[10px] ${SEV_COLOR[r.severity]}`}>{r.severity}</span>
              <button onClick={() => dismiss(r.recommendation_id)} className="text-slate-500 hover:text-slate-300">
                dismiss ✕
              </button>
            </div>
            <div className="mt-1 truncate text-slate-300">{r.title}</div>
            <div className="truncate text-[10px] text-slate-500">
              {r.affected_entity.type}: {r.affected_entity.id} · {r.estimated_impact.value}
            </div>
          </div>
        ))}
      </Section>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">{title}</div>
      {children}
    </section>
  );
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-slate-600">{children}</p>;
}
function PinRow({ href, label, onUnpin }: { href: string; label: string; onUnpin: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded border border-slate-800 px-2 py-1 text-xs">
      <Link href={href} className="truncate text-sky-300 hover:underline">
        {label}
      </Link>
      <button onClick={onUnpin} className="text-slate-500 hover:text-slate-300" aria-label="Unpin">
        ✕
      </button>
    </div>
  );
}
