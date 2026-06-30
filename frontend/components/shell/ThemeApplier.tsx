"use client";

import { useEffect } from "react";
import { useSettingsStore } from "@/lib/stores/settings";

/**
 * Applies the settings theme to <html> as a `dark` class (Tailwind class strategy).
 * "system" follows the OS preference. Mounted once in the AppShell.
 */
export function ThemeApplier() {
  const theme = useSettingsStore((s) => s.theme);
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark =
      typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = theme === "dark" || (theme === "system" && prefersDark);
    root.classList.toggle("dark", dark);
  }, [theme]);
  return null;
}
