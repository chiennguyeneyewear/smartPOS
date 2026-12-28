import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { BottomNav } from "./bottom-nav";
import { InstallHint } from "./install-hint";
import { PageBoundary } from "./page-boundary";

const SIDEBAR_KEY = "smartpos-sidebar";

export function AppShell() {
  // Menu thu gọn thành biểu tượng theo mặc định; máy nào mở rộng thì nhớ cho máy đó.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) !== "open");
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  const mainRef = useRef<HTMLElement>(null);
  // braces matter: newer browsers return a promise from scrollTo, which React would try to run as clean-up
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  function toggle() {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "open" : "closed");
    setCollapsed(!collapsed);
  }

  return (
    // dvh, not vh: on iPhone Safari 100vh reaches behind the browser's own toolbar.
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <div className="hidden md:flex">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar />
        <main ref={mainRef} className="app-main flex-1 overflow-auto overscroll-contain bg-muted/50 p-3 md:p-5">
          {isMobile && <InstallHint />}
          {/* keyed, so a page that failed to download does not keep its error on the next one */}
          <PageBoundary key={pathname}>
            <Outlet />
          </PageBoundary>
        </main>
        {isMobile && <BottomNav />}
      </div>
    </div>
  );
}
