"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSearchStore } from "@/lib/stores/search";
import { hrefFor, type EntityKind } from "@/lib/nav";
import type { SearchResult } from "@/lib/analytics/search";

/**
 * Global command palette (T042 / FR-012) — Ctrl/Cmd+K opens it; type to search across
 * workflows/sessions/agents/prompts/models/providers; ↑/↓ to move, Enter to navigate
 * (via lib/nav, into the workspaces), Esc to close. Mounted once in the AppShell.
 */
export function CommandPalette() {
  const router = useRouter();
  const { open, query, results, recents, openPalette, closePalette, toggle, setQuery, run, pushRecent } =
    useSearchStore();
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global Ctrl/Cmd+K toggle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape") closePalette();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, closePalette]);

  // Debounced search as the query changes.
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => void run(), 150);
    return () => clearTimeout(id);
  }, [query, open, run]);

  useEffect(() => {
    if (open) {
      setActive(0);
      inputRef.current?.focus();
    }
  }, [open, results.length]);

  if (!open) {
    // Keep the keydown listener mounted but render nothing.
    return null;
  }

  const go = (r: SearchResult) => {
    pushRecent(query);
    closePalette();
    router.push(hrefFor(r.type as EntityKind, r.id));
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      go(results[active]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-24"
      onClick={closePalette}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onInputKey}
          placeholder="Search workflows, sessions, agents, prompts, models…"
          role="combobox"
          aria-expanded
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `palette-opt-${active}` : undefined}
          aria-label="Search entities"
          className="w-full bg-transparent px-4 py-3 text-sm text-slate-100 outline-none"
        />
        <div id="palette-results" role="listbox" aria-label="Search results" className="max-h-80 overflow-auto border-t border-slate-800">
          {query.trim() === "" && recents.length > 0 && (
            <div className="px-4 py-2 text-xs text-slate-500">
              Recent: {recents.map((r) => (
                <button key={r} onClick={() => setQuery(r)} className="mr-2 text-slate-400 hover:text-slate-200">
                  {r}
                </button>
              ))}
            </div>
          )}
          {results.length === 0 && query.trim() !== "" && (
            <p className="px-4 py-6 text-center text-xs text-slate-600">No matches.</p>
          )}
          {results.map((r, i) => (
            <button
              key={`${r.type}:${r.id}`}
              id={`palette-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onClick={() => go(r)}
              onMouseEnter={() => setActive(i)}
              className={`flex w-full items-center gap-3 px-4 py-2 text-left text-xs ${
                i === active ? "bg-slate-800" : "hover:bg-slate-800/50"
              }`}
            >
              <span className="w-16 shrink-0 uppercase text-slate-500">{r.type}</span>
              <span className="truncate text-slate-200">{r.label}</span>
              <span className="ml-auto shrink-0 tabular-nums text-emerald-300">{r.cost}</span>
            </button>
          ))}
        </div>
        <div className="border-t border-slate-800 px-4 py-1.5 text-[10px] text-slate-600">
          ↑↓ navigate · ↵ open · esc close
        </div>
      </div>
    </div>
  );
}

/** Exposed so the TopBar button can open the palette without prop drilling. */
export function useOpenPalette() {
  return useSearchStore((s) => s.openPalette);
}
