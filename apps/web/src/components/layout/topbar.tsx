import { useLocation } from "react-router-dom";
import { UserMenu } from "@/components/shared/user-menu";
import { QuickSearchButton } from "@/components/shared/quick-search";
import { PAGE_ACTIONS_SLOT_ID, PAGE_TITLE_SLOT_ID } from "@/components/shared/page-header";
import { InvoiceNotifications } from "./invoice-notifications";
import { pageTitle } from "./nav-items";

// Trang nào cần đặt nút lọc lên thanh trên thì đưa vào ô này (chỉ có trên màn hình rộng).
export const TOPBAR_SLOT_ID = "topbar-slot";

export function Topbar() {
  const { pathname } = useLocation();

  return (
    <header className="shrink-0 border-b bg-card pt-safe">
      <div className="flex h-14 items-center gap-2 px-3 md:gap-4 md:px-5">
        <p className="truncate text-lg font-semibold md:hidden">{pageTitle(pathname)}</p>
        <div id={PAGE_TITLE_SLOT_ID} className="hidden min-w-0 shrink-0 md:block" />
        <div id={TOPBAR_SLOT_ID} className="hidden min-w-0 items-center gap-2 lg:flex" />
        <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
          <div id={PAGE_ACTIONS_SLOT_ID} className="hidden items-center gap-2 empty:hidden md:flex" />
          <QuickSearchButton />
          <InvoiceNotifications />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
