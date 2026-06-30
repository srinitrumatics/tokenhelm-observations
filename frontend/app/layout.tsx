import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/shell/Sidebar";
import { TopBar } from "@/components/shell/TopBar";
import { ContextPanel } from "@/components/shell/ContextPanel";
import { ThemeApplier } from "@/components/shell/ThemeApplier";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { ObservationEventInspector } from "@/components/inspector/ObservationEventInspector";

export const metadata: Metadata = {
  title: "AI Runtime OS",
  description:
    "Runtime-first interface over immutable ObservationEvents: live monitoring, interactive analytics, deterministic replay, and graph exploration.",
};

/**
 * AppShell (FR-001) — sidebar (five workspaces) + top bar + workspace content +
 * persistent context panel, with the universal inspector mounted globally. Theme is
 * applied from settingsStore. The old eight-page nav is gone.
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <ThemeApplier />
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main className="min-w-0 flex-1 overflow-auto px-6 py-5">{children}</main>
          </div>
          <ContextPanel />
        </div>
        <CommandPalette />
        <ObservationEventInspector />
      </body>
    </html>
  );
}
