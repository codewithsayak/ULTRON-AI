import { useEffect, useState } from "react";
import { Ambience } from "./components/Ambience";
import { CommandPalette } from "./components/CommandPalette";
import { IntelRail } from "./components/IntelRail";
import { MobileNav, ShortcutsModal } from "./components/MobileNav";
import { Sidebar } from "./components/Sidebar";
import { Toasts } from "./components/Toasts";
import { TopBar } from "./components/TopBar";
import { ConsoleView } from "./components/views/ConsoleView";
import { MemoryView } from "./components/views/MemoryView";
import { PersonasView } from "./components/views/PersonasView";
import { SettingsView } from "./components/views/SettingsView";
import { TelemetryView } from "./components/views/TelemetryView";
import { useUltron } from "./lib/store";

export default function App() {
  const view = useUltron((s) => s.view);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (meta && e.key === "/") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="relative flex h-dvh w-full overflow-hidden">
      <Ambience />

      <div className="hidden md:flex">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          onOpenPalette={() => setPaletteOpen(true)}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        <div className="relative flex min-h-0 flex-1">
          <main className="relative flex min-w-0 flex-1 flex-col pb-14 md:pb-0">
            <div key={view} className="flex min-h-0 flex-1 flex-col animate-rise">
              {view === "console" && <ConsoleView />}
              {view === "telemetry" && <TelemetryView />}
              {view === "memory" && <MemoryView />}
              {view === "personas" && <PersonasView />}
              {view === "settings" && <SettingsView />}
            </div>
          </main>

          {view === "console" && <IntelRail />}
        </div>
      </div>

      <MobileNav />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <Toasts />
    </div>
  );
}
