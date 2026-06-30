"use client";

import { useSettingsStore, type Theme } from "@/lib/stores/settings";
import { useOpenPalette } from "@/components/shell/CommandPalette";
import { Breadcrumb } from "@/components/shell/Breadcrumb";

/**
 * Top bar — global affordances: command palette trigger (Ctrl/Cmd+K), persistent
 * breadcrumb context (FR-016), and the theme toggle.
 */
export function TopBar() {
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const openPalette = useOpenPalette();
  const cycle: Record<Theme, Theme> = { dark: "light", light: "system", system: "dark" };
  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/40 px-4 py-2">
      <div className="flex items-center gap-3">
        <button
          onClick={openPalette}
          className="rounded border border-slate-800 px-2 py-1 text-xs text-slate-400 hover:text-slate-100"
          title="Command palette"
        >
          Search&nbsp;<kbd className="rounded bg-slate-800 px-1">Ctrl K</kbd>
        </button>
        <Breadcrumb />
      </div>
      <button
        onClick={() => setTheme(cycle[theme])}
        className="rounded border border-slate-800 px-2 py-1 text-xs text-slate-300 hover:text-slate-100"
        aria-label="Toggle theme"
      >
        Theme: {theme}
      </button>
    </header>
  );
}
