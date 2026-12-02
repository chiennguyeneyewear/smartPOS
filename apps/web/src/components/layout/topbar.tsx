import { UserMenu } from "@/components/shared/user-menu";
import { ChristmasToggle } from "@/components/shared/christmas-toggle";
import { InvoiceNotifications } from "./invoice-notifications";

export function Topbar() {
  return (
    <header className="flex h-14 items-center justify-end gap-2 border-b bg-card px-4">
      <ChristmasToggle />
      <InvoiceNotifications />
      <UserMenu />
    </header>
  );
}
