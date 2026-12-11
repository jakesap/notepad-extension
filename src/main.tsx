import React from "react";
import ReactDOM from "react-dom/client";
import Popup from "./Popup";
import { ThemeProvider } from "./components/ui/theme-provider";
import { SidebarProvider } from "./components/ui/sidebar";
import {
  DensityProvider,
  applyDensity,
  readStoredDensity,
} from "./components/density-provider";

// Apply the saved size before the first render so the popup opens at the
// right dimensions without a resize flash.
applyDensity(readStoredDensity());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <DensityProvider>
        <SidebarProvider>
          <Popup />
        </SidebarProvider>
      </DensityProvider>
    </ThemeProvider>
  </React.StrictMode>
);
