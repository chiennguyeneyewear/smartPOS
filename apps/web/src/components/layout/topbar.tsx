import { Menu } from "lucide-react";
import { UserMenu } from "@/components/shared/user-menu";
import { InvoiceNotifications } from "./invoice-notifications";

// Trang nào cần đặt nút lọc lên thanh trên thì đưa vào ô này (chỉ có trên màn hình rộng).
export const TOPBAR_SLOT_ID = "topbar-slot";

export function Topbar({ onMenu }: { onMenu?: () => void }) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-end gap-2 border-b bg-card px-4">
      <button type="button" aria-label="Mở menu" onClick={onMenu} className="mr-auto rounded-md p-2 md:hidden">
        <Menu className="h-5 w-5" />
      </button>
      <div id={TOPBAR_SLOT_ID} className="mr-auto hidden min-w-0 items-center gap-3 lg:flex" />
      <InvoiceNotifications />
      <UserMenu />
    </header>
  );
}
