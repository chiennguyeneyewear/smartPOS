// Phiếu tạm tính: các con số của đơn đang bán xếp như tờ hóa đơn, khách nhìn vào là hiểu.
import { getLineTotal, type PosTab } from "@/stores/pos-store";
import { formatCurrency, cn } from "@/lib/utils";
import { FocusValue } from "@/components/shared/focus-value";

export function ReceiptSummary({ tab, total, compact }: { tab: PosTab; total: number; compact?: boolean }) {
  const quantity = tab.items.reduce((s, l) => s + l.quantity, 0);
  const goods = tab.items.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const off = goods - total;
  const row = "flex items-baseline justify-between gap-3";
  return (
    <div className={cn("receipt rounded-b-lg px-4", compact ? "pb-2 pt-1" : "pb-3 pt-2")}>
      {tab.items.length > 0 && (
        <dl className="space-y-0.5 pb-1.5 text-[13px] tabular-nums text-muted-foreground">
          <div className={row}>
            <dt>Tiền hàng, {quantity} món</dt>
            <dd>{formatCurrency(goods)}</dd>
          </div>
          {off > 0 && (
            <div className={row}>
              <dt>Giảm giá</dt>
              <dd className="text-destructive">−{formatCurrency(off)}</dd>
            </div>
          )}
        </dl>
      )}
      <div className={cn(row, tab.items.length > 0 && "receipt-rule pt-1.5")}>
        <span className="text-sm font-medium">Khách trả</span>
        <FocusValue value={total} className={cn("font-semibold tabular-nums", compact ? "text-2xl" : "text-3xl")}>
          {formatCurrency(total)}
        </FocusValue>
      </div>
    </div>
  );
}
