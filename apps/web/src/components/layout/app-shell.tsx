import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

const SIDEBAR_KEY = "smartpos-sidebar";

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  // Menu thu gọn thành biểu tượng theo mặc định; máy nào mở rộng thì nhớ cho máy đó.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) !== "open");
  const { pathname } = useLocation();
  useEffect(() => setMenuOpen(false), [pathname]);

  function toggle() {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "open" : "closed");
    setCollapsed(!collapsed);
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <div className="hidden md:flex">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
      </div>
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <Sidebar />
          <button
            type="button"
            aria-label="Đóng menu"
            className="flex-1 bg-black/40"
            onClick={() => setMenuOpen(false)}
          />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-auto p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
