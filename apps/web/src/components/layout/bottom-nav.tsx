import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { LogOut, Menu, RotateCw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLogout } from "@/features/auth/hooks";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { BOTTOM_BAR_ORDER, NAV_ITEMS } from "./nav-items";
import { InstallSteps, canInstallOnIos } from "./install-hint";

const BAR_SIZE = 4;

const itemClass = (active: boolean) =>
  cn(
    "flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium leading-none",
    active ? "text-primary" : "text-muted-foreground",
  );

// Phone navigation: the four most used pages under the thumb, everything else behind "Thêm".
export function BottomNav() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => setMoreOpen(false), [pathname]);

  const allowed = NAV_ITEMS.filter((item) => user?.menuAccess.includes(item.menuKey));
  const rank = (to: string) => {
    const i = BOTTOM_BAR_ORDER.indexOf(to);
    return i === -1 ? BOTTOM_BAR_ORDER.length : i;
  };
  const sorted = [...allowed].sort((a, b) => rank(a.to) - rank(b.to));
  const bar = sorted.slice(0, BAR_SIZE);
  const rest = sorted.slice(BAR_SIZE);
  const moreActive = rest.some((item) => pathname.startsWith(item.to));

  return (
    <nav className="app-bottomnav shrink-0 border-t bg-card pb-safe md:hidden" aria-label="Điều hướng chính">
      <div className="flex">
        {bar.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => itemClass(isActive)}>
            <Icon className="h-[22px] w-[22px]" strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMoreOpen(true)} className={itemClass(moreActive)}>
          <Menu className="h-[22px] w-[22px]" strokeWidth={1.75} />
          Thêm
        </button>
      </div>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{user?.username}</DialogTitle>
          </DialogHeader>
          {rest.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {rest.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      "flex h-20 flex-col items-center justify-center gap-2 rounded-xl border text-[13px] font-medium",
                      isActive ? "border-primary bg-primary/10 text-primary" : "text-foreground active:bg-accent",
                    )
                  }
                >
                  <Icon className="h-6 w-6" strokeWidth={1.5} />
                  {label}
                </NavLink>
              ))}
            </div>
          )}
          {canInstallOnIos() && (
            <div className="rounded-xl bg-muted p-3">
              <p className="mb-2 text-sm font-semibold">Cài như app trên iPhone</p>
              <InstallSteps />
            </div>
          )}
          <div className="divide-y rounded-xl border">
            {/* An app opened from the home screen has no reload button of its own. */}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex h-12 w-full items-center gap-3 px-3 text-sm"
            >
              <RotateCw className="h-4 w-4 text-muted-foreground" /> Tải lại dữ liệu
            </button>
            <button
              type="button"
              onClick={() => logout.mutate()}
              className="flex h-12 w-full items-center gap-3 px-3 text-sm text-destructive"
            >
              <LogOut className="h-4 w-4" /> Đăng xuất
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </nav>
  );
}
