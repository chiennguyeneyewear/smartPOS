import { forwardRef, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import type { CustomerSummary } from "@smartpos/shared";
import { useCustomerSearch } from "@/features/customers/hooks";
import { useSearchDropdown } from "@/hooks/use-search-dropdown";
import { Input } from "@/components/ui/input";
import { CustomerDetailDialog } from "@/components/shared/customer-detail-dialog";
import { CustomerDue } from "./customer-due";

interface CustomerSearchBoxProps {
  customer?: CustomerSummary;
  onSelect: (customer: CustomerSummary | undefined) => void;
  // Passed what's currently typed, so a search that came up empty can be carried into "Thêm khách hàng mới".
  onRequestQuickAdd: (query: string) => void;
}

export const CustomerSearchBox = forwardRef<HTMLInputElement, CustomerSearchBoxProps>(function CustomerSearchBox(
  { customer, onSelect, onRequestQuickAdd },
  ref,
) {
  const [search, setSearch] = useState("");
  const [detailOpen, setDetailOpen] = useState(false);
  const { open, openNow, closeSoon, closeNow } = useSearchDropdown();
  const { data: results } = useCustomerSearch(search);

  if (customer) {
    return (
      <div className="flex items-center justify-between rounded-md border bg-accent/40 px-3 py-2 text-sm">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setDetailOpen(true)}
            className="block text-left hover:underline"
            title="Xem thông tin khách hàng"
          >
            <p className="font-medium text-primary">{customer.name}</p>
            <p className="text-xs text-muted-foreground">{customer.phone}</p>
          </button>
          <CustomerDue customer={customer} onOpenDetail={() => setDetailOpen(true)} />
        </div>
        <button
          type="button"
          aria-label="Bỏ khách hàng"
          onClick={() => onSelect(undefined)}
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground touch:h-10 touch:w-10"
        >
          <X className="h-4 w-4" />
        </button>
        <CustomerDetailDialog
          customerId={detailOpen ? customer.id : null}
          onOpenChange={(o) => setDetailOpen(o)}
        />
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={ref}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              openNow();
            }}
            onFocus={openNow}
            onBlur={() => closeSoon()}
            placeholder="Tìm khách theo tên, số điện thoại"
            className="pl-8 pr-10"
          />
          {!search && (
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border px-1.5 font-sans text-[11px] font-medium text-muted-foreground max-md:hidden touch:hidden">
              F4
            </kbd>
          )}
        </div>
        <button
          onClick={() => onRequestQuickAdd(search)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent touch:h-11 touch:w-11"
          title="Thêm khách hàng mới"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {open && search.length > 0 && (
        <div className="absolute z-20 mt-1 w-full rounded-md border bg-popover shadow-md">
          {results && results.length > 0 ? (
            results.map((c) => (
              <button
                key={c.id}
                onMouseDown={() => {
                  onSelect(c);
                  setSearch("");
                  closeNow();
                }}
                className="flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-accent touch:py-3"
              >
                <span className="font-medium">{c.name}</span>
                <span className="text-xs text-muted-foreground">{c.phone}</span>
              </button>
            ))
          ) : (
            <button
              type="button"
              onMouseDown={() => onRequestQuickAdd(search)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent"
            >
              <span className="text-muted-foreground">Không tìm thấy khách hàng</span>
              <span className="flex items-center gap-1 font-medium text-primary">
                <Plus className="h-3.5 w-3.5" /> Thêm mới
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
});
