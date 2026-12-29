// Các con số của đơn đang bán, khách nhìn vào là hiểu: tiền hàng, giảm giá, số phải trả.
import { getLineTotal, type PosTab } from "@/stores/pos-store";
import { formatCurrency, cn } from "@/lib/utils";

export function ReceiptSummary({ tab, total, compact }: { tab: PosTab; total: number; compact?: boolean }) {
  const quantity = tab.items.reduce((s, l) => s + l.quantity, 0);
  const goods = tab.items.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const off = goods - total;
  const row = "flex items-baseline justify-between gap-3";
  return (
    <div className="tabular-nums">
      {tab.items.length > 0 && (
        <dl className="space-y-0.5 text-sm text-muted-foreground">
          <div className={row}>
            <dt>Tiền hàng ({quantity} món)</dt>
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
      <div className={row}>
        <span className="text-base font-medium">Khách trả</span>
        <span className={cn("font-semibold", compact ? "text-2xl" : "text-3xl")}>{formatCurrency(total)}</span>
      </div>
    </div>
  );
}
