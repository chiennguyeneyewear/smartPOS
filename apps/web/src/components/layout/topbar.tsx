import { useLocation } from "react-router-dom";
import { UserMenu } from "@/components/shared/user-menu";
import { QuickSearchButton } from "@/components/shared/quick-search";
import { InvoiceNotifications } from "./invoice-notifications";
import { pageTitle } from "./nav-items";

// Trang nào cần đặt nút lọc lên thanh trên thì đưa vào ô này (chỉ có trên màn hình rộng).
export const TOPBAR_SLOT_ID = "topbar-slot";

export function Topbar() {
  const { pathname } = useLocation();

  return (
    <header className="shrink-0 border-b bg-card pt-safe">
      <div className="flex h-14 items-center justify-end gap-2 px-3 md:h-14 md:px-4">
        <p className="mr-auto truncate text-lg font-semibold md:hidden">{pageTitle(pathname)}</p>
        <div id={TOPBAR_SLOT_ID} className="mr-auto hidden min-w-0 items-center gap-3 lg:flex" />
        <QuickSearchButton />
        <InvoiceNotifications />
        <UserMenu />
      </div>
    </header>
  );
}
