// BẢN DEMO ý tưởng cho trang Tổng quan (/dashboard-demo). Không thay thế trang đang dùng.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth-store";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import {
  useBranchComparisonReport,
  useCategoryPerformanceReport,
  useDashboardSummary,
  useProfitReport,
  useRevenueReport,
  useSalesStaffPerformanceReport,
  useTopProductsReport,
} from "@/features/reports/hooks";
import { useInvoices } from "@/features/sales/hooks";
import { usePreorders } from "@/features/preorders/hooks";
import { useStock } from "@/features/inventory/hooks";
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { cn } from "@/lib/utils";
import { ColumnBars, MoneyValue, RankedBars, formatCompact, formatFull } from "./dashboard-widgets";

const PERIODS: { value: PeriodPreset; label: string }[] = [
  { value: "today", label: "Hôm nay" },
  { value: "yesterday", label: "Hôm qua" },
  { value: "last_7_days", label: "7 ngày" },
  { value: "this_month", label: "Tháng này" },
  { value: "this_year", label: "Năm này" },
];

const SELLER_SINCE_ISO = new Date("2026-10-01T00:00:00+07:00").toISOString();
const DAY_MS = 86_400_000;
const CARD = "rounded-xl p-5 shadow-none";
const TITLE = "text-[15px] font-medium leading-5";
const MUTED = "text-[13px] leading-5 text-muted-foreground";

const pad = (n: number) => String(n).padStart(2, "0");

// Trục thời gian liền mạch: ngày (hoặc tháng) không bán vẫn có cột 0, để không bị hiểu nhầm.
function fillGaps(data: { period: string; revenue: number }[], from: Date, to: Date, groupBy: "day" | "month") {
  const found = new Map(data.map((d) => [d.period, d.revenue]));
  const out: { period: string; revenue: number }[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), groupBy === "month" ? 1 : from.getDate());
  while (cursor <= to) {
    const month = `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}`;
    const key = groupBy === "month" ? month : `${month}-${pad(cursor.getDate())}`;
    out.push({ period: key, revenue: found.get(key) ?? 0 });
    if (groupBy === "month") cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function Figure({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="min-w-0">
      <p className={MUTED}>{label}</p>
      <p className="mt-1 text-lg font-medium leading-7 tabular-nums">{value}</p>
      {note && <p className="text-xs leading-4 text-muted-foreground">{note}</p>}
    </div>
  );
}

function Todo({
  to,
  label,
  detail,
  value,
  urgent,
}: {
  to: string;
  label: string;
  detail: string;
  value: string;
  urgent?: boolean;
}) {
  return (
    <li>
      <Link
        to={to}
        className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn("h-2 w-2 shrink-0 rounded-full", urgent ? "bg-destructive" : "bg-muted-foreground/30")} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-5">{label}</span>
          <span className={cn("block text-xs leading-4", urgent ? "text-destructive" : "text-muted-foreground")}>
            {detail}
          </span>
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums">{value}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
      </Link>
    </li>
  );
}

export function DashboardDemoPage() {
  const branchId = useReportBranchId();
  const firstBranchId = useAuthStore((s) => s.user?.branches[0]?.id ?? "");
  const [preset, setPreset] = useState<PeriodPreset>("this_year");

  const range = getPeriodRange(preset);
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const previousEnd = new Date(range.from.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - (range.to.getTime() - range.from.getTime()));
  const days = Math.ceil((range.to.getTime() - range.from.getTime()) / DAY_MS);
  const groupBy = days <= 1 ? "hour" : days <= 31 ? "day" : "month";

  const { data: summary } = useDashboardSummary({ branchId, from, to });
  const { data: previous } = useDashboardSummary({
    branchId,
    from: previousStart.toISOString(),
    to: previousEnd.toISOString(),
  });
  const { data: profit } = useProfitReport({ branchId, from, to });
  const { data: series } = useRevenueReport({ branchId, from, to, groupBy });
  const { data: branches } = useBranchComparisonReport({ from, to });
  const { data: categories } = useCategoryPerformanceReport({ branchId, from, to });
  const { data: products } = useTopProductsReport({ branchId, from, to, limit: 5, sortBy: "quantity" });
  const { data: sellers } = useSalesStaffPerformanceReport({
    branchId,
    from: from > SELLER_SINCE_ISO ? from : SELLER_SINCE_ISO,
    to,
  });
  const { data: partial } = useInvoices({ paymentStatus: "PARTIAL", status: "COMPLETED" });
  const { data: pending } = useInvoices({ paymentStatus: "PENDING", status: "COMPLETED" });
  const { data: preorders } = usePreorders({ status: "DEPOSITED" });
  const { data: stock } = useStock({ branchId: branchId ?? firstBranchId });

  const revenue = summary?.revenue ?? 0;
  const count = summary?.invoiceCount ?? 0;
  const gross = revenue - (profit?.cost ?? 0);
  const before = previous?.revenue ?? 0;
  const delta = revenue - before;

  const owed = (partial ?? []).map((inv) => ({
    amount: inv.totalAmount - inv.depositAmount - inv.payments.reduce((s, p) => s + p.amount, 0),
    days: Math.floor((Date.now() - new Date(inv.completedAt ?? inv.createdAt).getTime()) / DAY_MS),
  }));
  const owedTotal = owed.reduce((s, x) => s + x.amount, 0);
  const owedOld = owed.filter((x) => x.days >= 14).length;
  const pendingTotal = (pending ?? []).reduce((s, inv) => s + inv.totalAmount - inv.depositAmount, 0);
  const preorderRest = (preorders ?? []).reduce((s, p) => s + p.subTotal - p.depositAmount, 0);
  const watched = (stock ?? []).filter((s) => s.product.reorderThreshold != null);
  const low = watched.filter((s) => s.quantity < (s.product.reorderThreshold ?? 0));

  const chart = groupBy === "hour" ? (series ?? []) : fillGaps(series ?? [], range.from, range.to, groupBy);
  const categoryTotal = (categories ?? []).reduce((s, c) => s + c.revenue, 0);
  const branchRows = [...(branches ?? [])].sort((a, b) => a.branchName.localeCompare(b.branchName, "vi"));
  const branchTotal = branchRows.reduce((s, b) => s + b.revenue, 0);

  return (
    <div className="-m-4 min-h-[calc(100%+2rem)] bg-muted/50 p-4 md:p-6">
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-2">
          <div>
            <h1 className="text-2xl font-medium leading-8">Tổng quan</h1>
            <p className="mt-1 text-sm text-muted-foreground">Bản demo ý tưởng, trang đang dùng không đổi</p>
          </div>
          <div className="inline-flex flex-wrap gap-1 rounded-lg bg-muted p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                aria-pressed={preset === p.value}
                onClick={() => setPreset(p.value)}
                className={cn(
                  "h-8 rounded-md px-3 text-[13px] font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  preset === p.value && "bg-background text-foreground shadow-sm",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <Card className={cn(CARD, "flex flex-col gap-4 xl:col-span-7")}>
            <div className="flex flex-1 flex-col justify-center">
              <p className={MUTED}>Doanh thu</p>
              <MoneyValue value={revenue} className="mt-1 block text-5xl font-medium leading-[56px]" />
              <p className="mt-1 text-sm text-muted-foreground">
                {before === 0 ? (
                  "Kỳ trước chưa có doanh thu để so"
                ) : (
                  <>
                    <span className={delta >= 0 ? "text-success" : "text-destructive"}>
                      {delta >= 0 ? "Hơn" : "Kém"} {formatFull(Math.abs(delta))} ₫
                    </span>{" "}
                    so với kỳ trước ({formatFull(before)} ₫)
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-4">
              <Figure label="Số đơn" value={count} />
              <Figure label="Trung bình mỗi đơn" value={`${formatFull(count ? revenue / count : 0)} ₫`} />
              <Figure
                label="Lãi gộp"
                value={`${formatFull(gross)} ₫`}
                note={`${revenue > 0 ? Math.round((gross / revenue) * 100) : 0}%, chưa trừ chi tiêu`}
              />
              <Figure label="Đơn hủy" value={summary?.cancelledCount ?? 0} />
            </div>
          </Card>

          <Card className={cn(CARD, "xl:col-span-5")}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={TITLE}>Cần xử lý</h2>
              <span className={MUTED}>Hiện tại, không theo kỳ</span>
            </div>
            <ul className="-mx-2 mt-2">
              <Todo
                to="/orders"
                label="Còn phải thu"
                detail={owedOld > 0 ? `${owedOld} hóa đơn quá 14 ngày` : `${owed.length} hóa đơn`}
                value={`${formatCompact(owedTotal)}`}
                urgent={owedOld > 0}
              />
              <Todo
                to="/orders"
                label="Chờ xác nhận thanh toán"
                detail={`${pending?.length ?? 0} hóa đơn`}
                value={formatCompact(pendingTotal)}
                urgent={(pending?.length ?? 0) > 0}
              />
              <Todo
                to="/preorders"
                label="Đơn đặt cọc chưa giao"
                detail={`${preorders?.length ?? 0} đơn, còn thu khi giao`}
                value={formatCompact(preorderRest)}
              />
              <Todo
                to="/inventory/products"
                label="Hàng sắp hết"
                detail={watched.length === 0 ? "Chưa món nào đặt mức tồn tối thiểu" : `Trong ${watched.length} món đang theo dõi`}
                value={watched.length === 0 ? "—" : String(low.length)}
                urgent={low.length > 0}
              />
            </ul>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <Card className={cn(CARD, "xl:col-span-8")}>
            <h2 className={TITLE}>
              Doanh thu theo {groupBy === "hour" ? "giờ" : groupBy === "day" ? "ngày" : "tháng"}
            </h2>
            <div className="mt-4 h-72">
              <ColumnBars data={chart} />
            </div>
          </Card>

          <Card className={cn(CARD, "xl:col-span-4")}>
            <h2 className={TITLE}>Bán được gì</h2>
            <ul className="mt-3 space-y-4">
              {(categories ?? []).map((c) => (
                <li key={c.categoryId}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {categoryTotal > 0 ? Math.round((c.revenue / categoryTotal) * 100) : 0}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${categoryTotal > 0 ? (c.revenue / categoryTotal) * 100 : 0}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                    {formatCompact(c.revenue)}, {c.quantity} món
                  </p>
                </li>
              ))}
              {!categories?.length && <li className={MUTED}>Chưa có dữ liệu</li>}
            </ul>
          </Card>
        </div>

        <Card className={cn(CARD, "overflow-x-auto")}>
          <h2 className={TITLE}>Ba cơ sở</h2>
          <table className="mt-3 w-full min-w-[560px] text-sm tabular-nums">
            <thead>
              <tr className="border-b text-left text-[13px] text-muted-foreground">
                <th className="pb-2 font-normal">Cơ sở</th>
                <th className="pb-2 text-right font-normal">Doanh thu</th>
                <th className="pb-2 text-right font-normal">Số đơn</th>
                <th className="pb-2 text-right font-normal">Trung bình mỗi đơn</th>
                <th className="w-[30%] pb-2 pl-8 font-normal">Tỷ trọng</th>
              </tr>
            </thead>
            <tbody>
              {branchRows.map((b) => {
                const share = branchTotal > 0 ? (b.revenue / branchTotal) * 100 : 0;
                return (
                  <tr key={b.branchId} className="border-b last:border-0">
                    <td className="py-3">{b.branchName}</td>
                    <td className="py-3 text-right font-medium">{formatFull(b.revenue)} ₫</td>
                    <td className="py-3 text-right">{b.invoiceCount}</td>
                    <td className="py-3 text-right">
                      {formatFull(b.invoiceCount ? b.revenue / b.invoiceCount : 0)} ₫
                    </td>
                    <td className="py-3 pl-8">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                        </div>
                        <span className="w-10 text-right">{Math.round(share)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className={CARD}>
            <h2 className={TITLE}>Người bán</h2>
            <p className="mt-1 text-xs text-muted-foreground">Tính từ 01/10/2026, người chưa bán được ẩn đi</p>
            <div className="mt-2">
              {sellers?.data.some((s) => s.revenue > 0) ? (
                <RankedBars
                  items={sellers.data
                    .filter((s) => s.revenue > 0)
                    .map((s) => ({ key: s.sellerId, name: s.name, value: s.revenue }))}
                  formatLabel={formatCompact}
                  formatTooltip={formatFull}
                />
              ) : (
                <p className={MUTED}>Chưa có ai được ghi là người bán trong kỳ này</p>
              )}
              {!!sellers?.unassignedRevenue && (
                <p className="mt-3 border-t pt-3 text-[13px] text-destructive">
                  Còn {formatCompact(sellers.unassignedRevenue)} hàng bán chưa ghi người bán, nên bảng này chưa đầy đủ
                </p>
              )}
            </div>
          </Card>

          <Card className={CARD}>
            <h2 className={TITLE}>5 món bán nhiều nhất</h2>
            <p className="mt-1 text-xs text-muted-foreground">Theo số lượng, để biết cần nhập gì</p>
            <div className="mt-2">
              {products?.length ? (
                <RankedBars
                  items={products.map((p) => ({ key: p.productId, name: p.name, value: p.quantity }))}
                  formatLabel={String}
                  formatTooltip={String}
                />
              ) : (
                <p className={MUTED}>Chưa có dữ liệu</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
