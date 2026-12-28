// Bảng bật tắt ý tưởng của bản mẫu, và hai nút mở (bảng này, ô tìm nhanh) đặt trên thanh đầu trang.
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Lightbulb, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";
import { IDEAS, useIdea, useIdeas, type Theme } from "./ideas";
import { QuickSearch } from "./quick-search";

const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Sáng" },
  { value: "dark", label: "Tối" },
  { value: "auto", label: "Theo máy" },
];

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-9 flex-1 rounded-md text-sm font-medium text-muted-foreground transition-colors",
            value === o.value && "bg-background text-foreground shadow-sm",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function IdeaPanel() {
  const { panelOpen, setPanelOpen, fresh, setFresh, on, toggle, theme, setTheme, seen } = useIdeas();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  // Lần đầu đăng nhập vào bản mẫu thì mở sẵn, để biết có gì mới.
  useEffect(() => {
    if (user && !seen) setPanelOpen(true);
  }, [user, seen, setPanelOpen]);

  const allowed = (to: string) => NAV_ITEMS.some((i) => i.to === to && user?.menuAccess.includes(i.menuKey));

  return (
    <>
      <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ý tưởng mới</DialogTitle>
            <DialogDescription>Bật tắt từng ý để so. Bố cục giữ nguyên, trang đang bán không bị đụng tới.</DialogDescription>
          </DialogHeader>
          <Segmented
            label="Bản đang xem"
            value={fresh ? "new" : "old"}
            options={[
              { value: "old", label: "Bản đang chạy" },
              { value: "new", label: "Bản mẫu mới" },
            ]}
            onChange={(v) => setFresh(v === "new")}
          />
          <ul className={cn("divide-y rounded-xl border", !fresh && "pointer-events-none opacity-40")}>
            {IDEAS.map((idea, i) => (
              <li key={idea.key} className="flex items-start gap-3 p-3">
                <span className="w-4 shrink-0 text-sm tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{idea.name}</span>
                  <span className="block text-[13px] leading-5 text-muted-foreground">{idea.hint}</span>
                  {idea.to && user && allowed(idea.to) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPanelOpen(false);
                        navigate(idea.to!);
                      }}
                      className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
                    >
                      Xem <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on[idea.key]}
                  aria-label={idea.name}
                  onClick={() => toggle(idea.key)}
                  className={cn(
                    "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors",
                    on[idea.key] ? "bg-primary" : "bg-muted-foreground/30",
                  )}
                >
                  <span
                    className={cn(
                      "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                      on[idea.key] && "translate-x-5",
                    )}
                  />
                </button>
              </li>
            ))}
          </ul>
          <div className={cn("space-y-1.5", !fresh && "pointer-events-none opacity-40")}>
            <p className="text-sm font-medium">{IDEAS.length + 1}. Giao diện tối cho buổi tối ở quầy</p>
            <Segmented label="Giao diện" value={theme} options={THEMES} onChange={setTheme} />
          </div>
        </DialogContent>
      </Dialog>
      <QuickSearch />
    </>
  );
}

export function DemoButtons({ className, search = true }: { className?: string; search?: boolean }) {
  const setPanelOpen = useIdeas((s) => s.setPanelOpen);
  const setSearchOpen = useIdeas((s) => s.setSearchOpen);
  const finding = useIdea("tim");
  const base = cn(
    "flex h-9 shrink-0 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium transition-colors hover:bg-accent touch:h-11 touch:min-w-11",
    className,
  );
  return (
    <>
      {search && finding && (
        <button type="button" onClick={() => setSearchOpen(true)} aria-label="Tìm nhanh" title="Tìm nhanh (Ctrl K)" className={base}>
          <Search className="h-5 w-5" strokeWidth={1.75} />
          <kbd className="hidden rounded border border-current/30 px-1.5 font-sans text-[11px] opacity-70 xl:inline touch:hidden">
            Ctrl K
          </kbd>
        </button>
      )}
      <button type="button" onClick={() => setPanelOpen(true)} aria-label="Ý tưởng mới" title="Ý tưởng mới" className={base}>
        <Lightbulb className="h-5 w-5" strokeWidth={1.75} />
        <span className="hidden lg:inline">Ý tưởng</span>
      </button>
    </>
  );
}
