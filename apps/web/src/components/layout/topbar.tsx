import { Menu } from "lucide-react";
import { UserMenu } from "@/components/shared/user-menu";
import { InvoiceNotifications } from "./invoice-notifications";

export function Topbar({ onMenu }: { onMenu?: () => void }) {
  return (
    <header className="flex h-14 items-center justify-end gap-2 border-b bg-card px-4">
      <button type="button" aria-label="Mở menu" onClick={onMenu} className="mr-auto rounded-md p-2 md:hidden">
        <Menu className="h-5 w-5" />
      </button>
      <InvoiceNotifications />
      <UserMenu />
    </header>
  );
}
