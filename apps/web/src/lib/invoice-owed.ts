import type { InvoiceListItem } from "@/features/sales/api";

// What a partly paid invoice still has to collect.
export function amountStillOwed(inv: InvoiceListItem): number {
  return Math.max(0, inv.totalAmount - inv.depositAmount - inv.payments.reduce((s, p) => s + p.amount, 0));
}
