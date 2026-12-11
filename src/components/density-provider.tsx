import { createContext, useContext, useEffect, useState } from "react";

// UI size / density of the popup. Applied as `data-density` on <html>; the
// actual sizes live in src/index.css (root font-size + popup dimensions) and
// in the `compact:` / `large:` Tailwind variants (tailwind.config.js).
export type Density = "default" | "compact" | "large";

export const DENSITIES: { value: Density; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
];

const DEFAULT_STORAGE_KEY = "notepad-density";

function isDensity(value: unknown): value is Density {
  return value === "default" || value === "compact" || value === "large";
}

export function readStoredDensity(storageKey = DEFAULT_STORAGE_KEY): Density {
  try {
    const stored = localStorage.getItem(storageKey);
    return isDensity(stored) ? stored : "default";
  } catch {
    return "default";
  }
}

export function applyDensity(density: Density) {
  document.documentElement.dataset.density = density;
}

type DensityProviderState = {
  density: Density;
  setDensity: (density: Density) => void;
};

const DensityProviderContext = createContext<DensityProviderState>({
  density: "default",
  setDensity: () => null,
});

export function DensityProvider({
  children,
  storageKey = DEFAULT_STORAGE_KEY,
}: {
  children: React.ReactNode;
  storageKey?: string;
}) {
  const [density, setDensityState] = useState<Density>(() =>
    readStoredDensity(storageKey)
  );

  useEffect(() => {
    applyDensity(density);
  }, [density]);

  const value = {
    density,
    setDensity: (density: Density) => {
      try {
        localStorage.setItem(storageKey, density);
      } catch {
        // Storage unavailable: still apply for this session.
      }
      setDensityState(density);
    },
  };

  return (
    <DensityProviderContext.Provider value={value}>
      {children}
    </DensityProviderContext.Provider>
  );
}

export const useDensity = () => useContext(DensityProviderContext);
