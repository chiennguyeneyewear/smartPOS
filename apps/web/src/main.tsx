import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { queryClient } from "@/app/query-client";
import { Toaster } from "@/components/ui/toaster";
import { PrintReceiptRoot } from "@/components/shared/print-receipt-root";
import { QuickSearch } from "@/components/shared/quick-search";
import { startTheme } from "@/stores/theme-store";
import App from "./App";
import "./index.css";
import "./effects.css";

startTheme();

// After a new deploy the old page files are gone from the server: reload once to pick up the new ones.
window.addEventListener("vite:preloadError", () => {
  const last = Number(sessionStorage.getItem("smartpos-reloaded") ?? 0);
  if (!navigator.onLine || Date.now() - last < 60_000) return;
  sessionStorage.setItem("smartpos-reloaded", String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster />
        <PrintReceiptRoot />
        <QuickSearch />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
