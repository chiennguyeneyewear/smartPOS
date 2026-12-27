import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { preloadCommonPages } from "@/app/lazy-pages";
import { useAuthStore } from "@/stores/auth-store";
import { useSessionWatch } from "@/hooks/use-session-watch";
import { useRefreshOnResume } from "@/hooks/use-refresh-on-resume";
import { ConnectionBanner } from "@/components/layout/connection-banner";

export function ProtectedRoute() {
  const accessToken = useAuthStore((s) => s.accessToken);
  useSessionWatch();
  useRefreshOnResume();
  useEffect(() => {
    if (!accessToken) return;
    const timer = window.setTimeout(preloadCommonPages, 3000);
    return () => window.clearTimeout(timer);
  }, [accessToken]);
  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }
  return (
    <>
      <ConnectionBanner />
      <Outlet />
    </>
  );
}
