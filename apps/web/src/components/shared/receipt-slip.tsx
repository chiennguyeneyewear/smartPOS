// Tờ phiếu nhỏ "chạy ra khỏi máy in" khi vừa ra hóa đơn xong: nhìn lại được bán gì trước khi in.
import type { ReceiptData } from "@/stores/print-receipt-store";
import { formatCurrency } from "@/lib/utils";

export function ReceiptSlip({ data }: { data: ReceiptData }) {
  return (
    <div>
      {/* khe máy in */}
      <div className="mx-auto h-1.5 w-[92%] rounded-full bg-foreground/80" />
      <div className="slip mx-auto -mt-0.5 w-[84%] px-4 pt-3 text-[13px]">
        <p className="text-center font-medium">{data.storeName}</p>
        <p className="text-center text-xs tabular-nums text-muted-foreground">{data.code}</p>
        <ul className="receipt-rule mt-2 max-h-32 space-y-1 overflow-y-auto pt-2">
          {data.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">
                {item.quantity > 1 ? `${item.quantity} × ` : ""}
                {item.name}
              </span>
              <span className="shrink-0 tabular-nums">{formatCurrency(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        {data.discountAmount > 0 && (
          <div className="receipt-rule mt-2 flex justify-between pt-2">
            <span>Giảm giá</span>
            <span className="tabular-nums">−{formatCurrency(data.discountAmount)}</span>
          </div>
        )}
        <div className="receipt-rule mt-2 flex items-baseline justify-between pt-2">
          <span className="font-medium">Tổng cộng</span>
          <span className="text-2xl font-semibold tabular-nums">{formatCurrency(data.totalAmount)}</span>
        </div>
      </div>
    </div>
  );
}
