import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { CustomerSummary } from "@smartpos/shared";
import { useInvoices } from "@/features/sales/hooks";
import { useAuthStore } from "@/stores/auth-store";
import { amountStillOwed } from "@/lib/invoice-owed";
import { formatCurrency } from "@/lib/utils";

// Money this customer still owes, shown the moment they are picked at the till: they often come back to collect
// their glasses and pay the rest. Only says something when there is something to collect. A seller only sees
// their own invoices, so a blank here does not mean the customer owes nothing.
export function CustomerDue({ customer, onOpenDetail }: { customer: CustomerSummary; onOpenDetail: () => void }) {
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  const { data } = useInvoices({ customerId: customer.id });
  const completed = (data ?? []).filter((inv) => inv.status === "COMPLETED");
  const owing = completed.filter((inv) => inv.paymentStatus === "PARTIAL" && amountStillOwed(inv) > 0);
  const owed = owing.reduce((sum, inv) => sum + amountStillOwed(inv), 0);
  const last = completed[0]; // newest first
  const only = owing.length === 1 ? owing[0]! : null;
  const lineClass = "mt-1 flex items-center gap-1 text-left text-[13px] font-medium text-amber-800 touch:py-1";

  return (
    <>
      {customer.debtBalance > 0 && (
        <p className="mt-1 text-[13px] font-medium text-destructive">Nợ {formatCurrency(customer.debtBalance)}</p>
      )}
      {only && (
        <Link
          to={`/orders?q=${only.code}&day=${new Date(only.createdAt).toLocaleDateString("sv-SE")}`}
          className={lineClass}
        >
          Còn thu {formatCurrency(owed)} · đơn {only.code}
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      )}
      {owing.length > 1 && (
        <button type="button" onClick={onOpenDetail} className={lineClass}>
          Còn thu {formatCurrency(owed)} ở {owing.length} đơn
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
      {isAdmin && last && !only && owing.length === 0 && (
        <p className="mt-0.5 text-xs text-muted-foreground">
          Mua gần nhất {new Date(last.completedAt ?? last.createdAt).toLocaleDateString("vi-VN")}
        </p>
      )}
    </>
  );
}
