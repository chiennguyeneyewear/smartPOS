import { useState } from "react";
import type { PaymentMethod } from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { DatePicker } from "@/components/shared/date-picker";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useEndOfDayReport } from "@/features/reports/hooks";
import { ReportTable, StatStrip, money } from "./report-parts";

const METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  CARD: "Quẹt thẻ",
  DEBT: "Ghi nợ",
};

function todayValue() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function EndOfDayReportPage() {
  const reportBranchId = useReportBranchId();
  const [date, setDate] = useState(todayValue);
  const { data, isLoading } = useEndOfDayReport({ branchId: reportBranchId, date });
  const cancelled = data?.cancelledCount ?? 0;

  return (
    <div className="space-y-3">
      <PageHeader title="Báo cáo cuối ngày" />
      <DatePicker value={date} onChange={setDate} className="w-full md:w-48" />
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Đang tải dữ liệu...</p>
      ) : (
        <>
          <StatStrip
            items={[
              { label: "Doanh thu", value: money(data?.revenue ?? 0) },
              { label: "Hóa đơn hoàn thành", value: data?.invoiceCount ?? 0 },
              { label: "Hóa đơn đã hủy", value: cancelled, tone: cancelled > 0 ? "danger" : undefined },
            ]}
          />
          <ReportTable
            title="Tiền thu theo cách trả"
            head={["Cách trả", "Số tiền"]}
            empty="Chưa có giao dịch nào trong ngày này"
            rows={data?.paymentBreakdown.map((p) => ({
              key: p.method,
              cells: [METHOD_LABELS[p.method as PaymentMethod] ?? p.method, money(p.amount)],
            }))}
          />
        </>
      )}
    </div>
  );
}
