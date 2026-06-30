"use client";

import Link from "next/link";
import { hrefFor, activeKindToEntity } from "@/lib/nav";
import type { ActiveEntity } from "@/lib/runtime/types";

/**
 * Reusable "what is active now" panel — used for Running Workflows, Active Agents,
 * Active Sessions, and Current Models. Each row links to the entity (FR-015).
 */
export function ActivePanel({ title, entities }: { title: string; entities: ActiveEntity[] }) {
  return (
    <section className="rounded border border-slate-800 bg-slate-900/40">
      <div className="border-b border-slate-800 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title} ({entities.length})
      </div>
      {entities.length === 0 ? (
        <p className="px-3 py-4 text-center text-xs text-slate-600">None active</p>
      ) : (
        <ul className="divide-y divide-slate-800/60">
          {entities.slice(0, 8).map((e) => (
            <li key={e.key}>
              <Link
                href={hrefFor(activeKindToEntity(e.kind), e.key)}
                className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-slate-800/60"
              >
                <span className="truncate text-slate-200">{e.key}</span>
                <span className="ml-auto shrink-0 tabular-nums text-slate-500">{e.callCount}×</span>
                <span className="shrink-0 tabular-nums text-emerald-300">{e.cost}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
