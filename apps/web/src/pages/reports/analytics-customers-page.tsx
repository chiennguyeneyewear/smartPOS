import { useMemo, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useCustomerInsightsReport } from "@/features/reports/hooks";
import { PeriodSelect, StatStrip, count, money } from "./report-parts";

export function AnalyticsCustomersPage() {
  const reportBranchId = useReportBranchId();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const range = useMemo(() => getPeriodRange(preset), [preset]);
  const rangeParams = {
    branchId: reportBranchId,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  };

  const { data } = useCustomerInsightsReport(rangeParams);
  const debt = data?.totalDebt ?? 0;

  return (
    <div className="space-y-3">
      <PageHeader title="Phân tích khách hàng" />
      <PeriodSelect value={preset} onChange={setPreset} />
      <StatStrip
        items={[
          { label: "Tổng số khách hàng", value: count(data?.totalCustomers) },
          { label: "Khách có mua trong kỳ", value: count(data?.buyingCustomers) },
          { label: "Doanh thu trung bình mỗi khách", value: money(data?.avgRevenuePerCustomer) },
        ]}
      />
      <StatStrip
        items={[
          { label: "Số khách còn nợ", value: count(data?.debtCustomerCount) },
          { label: "Tổng công nợ", value: money(data?.totalDebt), tone: debt > 0 ? "danger" : undefined },
        ]}
      />
    </div>
  );
}
