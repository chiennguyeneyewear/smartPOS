import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { usePosStore } from "@/stores/pos-store";

export function InvoiceTabsBar() {
  const tabs = usePosStore((s) => s.tabs);
  const activeTabId = usePosStore((s) => s.activeTabId);
  const setActiveTab = usePosStore((s) => s.setActiveTab);
  const addTab = usePosStore((s) => s.addTab);
  const closeTab = usePosStore((s) => s.closeTab);
  // Closing a tab that still has products asks first; an empty one just closes.
  const [closing, setClosing] = useState<{ id: string; label: string } | null>(null);

  return (
    <div className="scrollbar-none flex h-11 min-w-0 flex-1 items-center gap-1 overflow-x-auto">
      {tabs.map((tab, index) => {
        const active = tab.id === activeTabId;
        return (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "group flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors touch:h-10",
              active
                ? "bg-white text-primary shadow-sm"
                : "text-primary-foreground/80 hover:bg-white/10 hover:text-primary-foreground",
            )}
          >
            <span className="whitespace-nowrap">Hóa đơn {index + 1}</span>
            {tab.items.length > 0 && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[11px]",
                  active ? "bg-primary/10 text-primary" : "bg-white/20 text-primary-foreground",
                )}
              >
                {tab.items.length}
              </span>
            )}
            {tabs.length > 1 && (
              <span
                role="button"
                aria-label={`Đóng hóa đơn ${index + 1}`}
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  if (tab.items.length > 0) setClosing({ id: tab.id, label: `Hóa đơn ${index + 1}` });
                  else closeTab(tab.id);
                }}
                // there is no hover on a touch screen, so the open tab always shows its close button there
                className={cn(
                  "rounded p-0.5 opacity-0 hover:bg-black/10 group-hover:opacity-100",
                  active ? "touch:-mr-1.5 touch:p-1.5 touch:opacity-100" : "touch:hidden",
                )}
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
          </button>
        );
      })}
      <button
        type="button"
        onClick={addTab}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-primary-foreground/80 hover:bg-white/10 hover:text-primary-foreground touch:h-10 touch:w-10"
        title="Thêm hóa đơn mới"
      >
        <Plus className="h-4 w-4" />
      </button>

      <Dialog open={!!closing} onOpenChange={(open) => !open && setClosing(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Đóng {closing?.label.toLowerCase()}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Các sản phẩm đang chọn trong hóa đơn này sẽ bị bỏ.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClosing(null)}>
              Giữ lại
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (closing) closeTab(closing.id);
                setClosing(null);
              }}
            >
              Đóng hóa đơn
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
