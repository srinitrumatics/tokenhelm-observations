"use client";

import { useSettingsStore, type Theme } from "@/lib/stores/settings";

/**
 * Settings (T011) — theme, the active-window minutes (FR-004), and density. Source
 * info is shown on the Runtime header (liveAvailable). All values persist locally.
 */
export default function SettingsPage() {
  const { theme, activeWindowMinutes, density, setTheme, setActiveWindow, setDensity } =
    useSettingsStore();

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-lg font-semibold text-slate-100">Settings</h1>

      <Field label="Theme" hint="Light, dark, or follow the OS.">
        <select
          value={theme}
          onChange={(e) => setTheme(e.target.value as Theme)}
          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
        >
          <option value="dark">dark</option>
          <option value="light">light</option>
          <option value="system">system</option>
        </select>
      </Field>

      <Field label="Active window (minutes)" hint="An entity is 'active' if it had an event within this window (FR-004).">
        <input
          type="number"
          min={1}
          value={activeWindowMinutes}
          onChange={(e) => setActiveWindow(Number(e.target.value))}
          className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm tabular-nums"
        />
      </Field>

      <Field label="Density" hint="Spacing of lists and tables.">
        <select
          value={density}
          onChange={(e) => setDensity(e.target.value as "comfortable" | "compact")}
          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm"
        >
          <option value="comfortable">comfortable</option>
          <option value="compact">compact</option>
        </select>
      </Field>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-slate-200">{label}</span>
      <div>{children}</div>
      <span className="block text-xs text-slate-500">{hint}</span>
    </label>
  );
}
