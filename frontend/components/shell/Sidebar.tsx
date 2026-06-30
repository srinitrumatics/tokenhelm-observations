"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Runtime OS primary navigation — the five workspaces replacing the old eight pages
 * (FR-001). Active workspace is highlighted from the current path.
 */
const WORKSPACES = [
  { href: "/runtime", label: "Runtime", icon: "◉" },
  { href: "/analytics", label: "Analytics", icon: "▦" },
  { href: "/replay", label: "Replay", icon: "⏵" },
  { href: "/explorer", label: "Explorer", icon: "⬡" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="flex w-16 shrink-0 flex-col border-r border-slate-800 bg-slate-900/60 px-2 py-4 md:w-48">
      <div className="px-2 pb-4 text-sm font-semibold text-slate-100">
        <span className="hidden md:inline">AI Runtime OS</span>
        <span className="md:hidden" aria-hidden>
          OS
        </span>
      </div>
      <nav aria-label="Workspaces" className="flex flex-col gap-1">
        {WORKSPACES.map((w) => {
          const active = pathname === w.href || (w.href === "/runtime" && pathname === "/");
          return (
            <Link
              key={w.href}
              href={w.href}
              aria-current={active ? "page" : undefined}
              title={w.label}
              className={`flex items-center gap-2 rounded px-3 py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                active
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
              }`}
            >
              <span aria-hidden className="text-slate-500">
                {w.icon}
              </span>
              <span className="hidden md:inline">{w.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
