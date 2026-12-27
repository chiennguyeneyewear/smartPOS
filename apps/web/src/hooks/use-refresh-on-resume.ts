import { useEffect } from "react";
import { queryClient } from "@/app/query-client";

const STALE_AFTER_MS = 2 * 60_000;
// Stored photos never change, so there is nothing to download again.
const KEEP = new Set(["product-image", "task-attachment"]);

// A phone keeps the app in memory for hours. Coming back to it after a while, reload what is on screen so
// nobody reads this morning's figures as if they were current.
export function useRefreshOnResume() {
  useEffect(() => {
    let hiddenAt = 0;
    function onVisibility() {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) {
        hiddenAt = 0;
        void queryClient.invalidateQueries({ predicate: (query) => !KEEP.has(String(query.queryKey[0])) });
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
}
