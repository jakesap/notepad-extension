import { useEffect, useRef, useState } from "react";
import { Check, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { DENSITIES, useDensity } from "./density-provider";

// Small settings popover shown in the sidebar footer. Each setting is its own
// <SettingsSection>, so new ones (e.g. a theme toggle) can be added as a
// sibling section without touching the others.

export function SettingsSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className="py-1">
      <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">
        {label}
      </div>
      {children}
    </div>
  );
}

export function SettingsOption({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-sm hover:bg-accent",
        selected && "font-medium"
      )}
    >
      {children}
      {selected && <Check className="h-4 w-4" />}
    </button>
  );
}

function DensitySection() {
  const { density, setDensity } = useDensity();
  return (
    <SettingsSection label="Size">
      {DENSITIES.map((d) => (
        <SettingsOption
          key={d.value}
          selected={density === d.value}
          onSelect={() => setDensity(d.value)}
        >
          {d.label}
        </SettingsOption>
      ))}
    </SettingsSection>
  );
}

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Settings"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center space-x-2 rounded-md p-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <Settings className="h-4 w-4" />
        <span>Settings</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-50 mb-1 w-full min-w-[9rem] rounded-md border bg-popover p-1 text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95"
        >
          <DensitySection />
          {/* Theme section goes here (separate <SettingsSection>). */}
        </div>
      )}
    </div>
  );
}
