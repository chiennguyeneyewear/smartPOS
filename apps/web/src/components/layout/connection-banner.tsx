import { useEffect, useState, useSyncExternalStore } from "react";
import { CloudOff, Loader2, WifiOff } from "lucide-react";
import { queryClient } from "@/app/query-client";
import { Button } from "@/components/ui/button";

const SLOW_AFTER_MS = 5_000;

// Without this, a failed load looks exactly like "no data": an empty list and no hint that the network or
// the server is the problem.
function serverProblem(error: unknown): boolean {
  const e = error as { response?: { status?: number }; request?: unknown } | null;
  if (!e) return false;
  if (e.response?.status !== undefined) return e.response.status >= 500;
  return !!e.request; // sent, but nothing came back
}

const subscribe = (onChange: () => void) => queryClient.getQueryCache().subscribe(onChange);

// "failed" | "waiting" | "ok", from the queries the current screen is actually using.
function snapshot(): "failed" | "waiting" | "ok" {
  const active = queryClient.getQueryCache().findAll({ type: "active" });
  if (active.some((q) => q.state.status === "error" && serverProblem(q.state.error))) return "failed";
  // "waiting" only while nothing at all has come back: that is a server still waking up, not one slow report
  const nothingYet = active.every((q) => q.state.data === undefined);
  if (nothingYet && active.some((q) => q.state.fetchStatus === "fetching")) return "waiting";
  return "ok";
}

function useOnline() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange);
      window.addEventListener("offline", onChange);
      return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
      };
    },
    () => navigator.onLine,
  );
}

export function ConnectionBanner() {
  const online = useOnline();
  const state = useSyncExternalStore(subscribe, snapshot);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (state !== "waiting") {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (online && state !== "failed" && !slow) return null;

  return (
    <div
      role="status"
      className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+4rem)] z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border bg-card px-3 py-2 text-sm shadow-lg"
    >
      {!online ? (
        <>
          <WifiOff className="h-4 w-4 shrink-0 text-destructive" />
          <p className="min-w-0 flex-1">Mất kết nối mạng, kiểm tra Wi-Fi hoặc 4G</p>
        </>
      ) : state === "failed" ? (
        <>
          <CloudOff className="h-4 w-4 shrink-0 text-destructive" />
          <p className="min-w-0 flex-1">Không tải được dữ liệu từ máy chủ</p>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() =>
              void queryClient.refetchQueries({ type: "active", predicate: (q) => q.state.status === "error" })
            }
          >
            Thử lại
          </Button>
        </>
      ) : (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
          <p className="min-w-0 flex-1">Đang chờ máy chủ, lần mở đầu có thể mất khoảng 30 giây</p>
        </>
      )}
    </div>
  );
}
