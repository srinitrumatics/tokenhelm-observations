"use client";

import Link from "next/link";
import { useSelectionStore } from "@/lib/stores/selection";
import { hrefFor } from "@/lib/nav";

/**
 * Breadcrumb (T043) — surfaces the persistent active/pinned context so it is visible
 * (and one click away) across every workspace (FR-016). Renders nothing when no
 * context is set.
 */
export function Breadcrumb() {
  const { activeWorkflowId, activeSessionId, pinnedWorkflowId, pinnedSessionId } = useSelectionStore();
  const items: { label: string; href: string }[] = [];
  if (activeWorkflowId) items.push({ label: `wf:${activeWorkflowId}`, href: hrefFor("workflow", activeWorkflowId) });
  if (activeSessionId) items.push({ label: `session:${activeSessionId}`, href: hrefFor("session", activeSessionId) });
  if (pinnedWorkflowId) items.push({ label: `📌 wf:${pinnedWorkflowId}`, href: hrefFor("workflow", pinnedWorkflowId) });
  if (pinnedSessionId) items.push({ label: `📌 session:${pinnedSessionId}`, href: hrefFor("session", pinnedSessionId) });

  if (items.length === 0) return null;
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      {items.map((it) => (
        <Link key={it.label} href={it.href} className="rounded bg-slate-800/60 px-2 py-0.5 hover:text-slate-200">
          {it.label}
        </Link>
      ))}
    </div>
  );
}
