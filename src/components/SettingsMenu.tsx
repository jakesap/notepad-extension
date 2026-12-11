import { Popover } from "@headlessui/react";
import { Maximize2, Minimize2, Monitor, Moon, Settings, Square, Sun } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Theme, useTheme } from "@/components/ui/theme-provider";
import { DENSITIES, Density, useDensity } from "@/components/density-provider";

/**
 * Gear button in the sidebar footer that opens a small settings panel.
 *
 * Each setting is its own self-contained section component rendered inside
 * <SettingsMenu>. To add a new option, write another `<XxxSetting />` built
 * from <SettingsSection> + <SegmentedControl> and list it below.
 */
export function SettingsMenu() {
  return (
    <Popover className="relative">
      <Popover.Button
        title="Settings"
        className="flex w-full items-center gap-2 rounded-md p-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <Settings className="h-4 w-4" />
        <span>Settings</span>
      </Popover.Button>
      <Popover.Panel className="absolute bottom-full left-0 z-50 mb-2 w-52 space-y-3 rounded-md border bg-popover p-2 text-popover-foreground shadow-md">
        <ThemeSetting />
        <DensitySetting />
        {/* Additional settings sections go here. */}
      </Popover.Panel>
    </Popover>
  );
}

/* ------------------------------------------------------------------ */
/* Theme                                                               */
/* ------------------------------------------------------------------ */

const THEME_OPTIONS: SegmentOption<Theme>[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function ThemeSetting() {
  const { theme, setTheme } = useTheme();
  return (
    <SettingsSection label="Theme">
      <SegmentedControl
        ariaLabel="Theme"
        options={THEME_OPTIONS}
        value={theme}
        onChange={setTheme}
      />
    </SettingsSection>
  );
}

/* ------------------------------------------------------------------ */
/* Size (density)                                                      */
/* ------------------------------------------------------------------ */

const DENSITY_ICONS: Record<Density, SegmentOption<Density>["icon"]> = {
  compact: Minimize2,
  default: Square,
  large: Maximize2,
};

const DENSITY_OPTIONS: SegmentOption<Density>[] = DENSITIES.map((d) => ({
  ...d,
  icon: DENSITY_ICONS[d.value],
}));

function DensitySetting() {
  const { density, setDensity } = useDensity();
  return (
    <SettingsSection label="Size">
      <SegmentedControl
        ariaLabel="Size"
        options={DENSITY_OPTIONS}
        value={density}
        onChange={setDensity}
      />
    </SettingsSection>
  );
}

/* ------------------------------------------------------------------ */
/* Shared building blocks                                              */
/* ------------------------------------------------------------------ */

export function SettingsSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="px-0.5 text-xs font-medium text-muted-foreground">
        {label}
      </div>
      {children}
    </div>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ComponentType<{ className?: string }>;
}

export function SegmentedControl<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
}: {
  ariaLabel: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid gap-1 rounded-md bg-muted p-0.5"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(({ value: v, label, icon: Icon }) => {
        const selected = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            title={label}
            onClick={() => onChange(v)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded px-1 py-1 text-[11px] leading-none outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
