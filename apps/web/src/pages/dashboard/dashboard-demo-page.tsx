// BẢN DEMO ý tưởng cho trang Tổng quan (/dashboard-demo). Không thay thế trang đang dùng.
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { DatePicker } from "@/components/shared/date-picker";
import { Card } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth-store";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import {
  useBranchComparisonReport,
  useCashFlowReport,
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
import { ColumnBars, RankedBars, formatCompact, formatFull } from "./dashboard-widgets";

const PERIODS: { value: PeriodPreset; label: string }[] = [
  { value: "today", label: "Hôm nay" },
  { value: "yesterday", label: "Hôm qua" },
  { value: "last_7_days", label: "7 ngày" },
  { value: "this_month", label: "Tháng này" },
  { value: "last_month", label: "Tháng trước" },
  { value: "this_year", label: "Năm này" },
  { value: "custom", label: "Tùy chỉnh" },
];

const SELLER_SINCE_ISO = new Date("2026-10-01T00:00:00+07:00").toISOString();
const DAY_MS = 86_400_000;
const CARD = "rounded-xl p-5 shadow-none";
const TITLE = "text-[15px] font-medium leading-5";
const MUTED = "text-[13px] leading-5 text-muted-foreground";

const pad = (n: number) => String(n).padStart(2, "0");
const inputDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const money = (value: number) => `${formatFull(value)} ₫`;

function formatRange(from: Date, to: Date) {
  const a = from.toLocaleDateString("vi-VN");
  const b = to.toLocaleDateString("vi-VN");
  return a === b ? a : `${a} – ${b}`;
}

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

// Một chỉ số lớn, luôn đi kèm mức tăng giảm so với kỳ liền trước.
function Kpi({
  label,
  value,
  current,
  previous,
  format,
  note,
  negative,
}: {
  label: string;
  value: string;
  current: number | undefined;
  previous: number | undefined;
  format: (n: number) => string;
  note?: string;
  negative?: boolean;
}) {
  const ready = current !== undefined && previous !== undefined;
  let change: { up: boolean; text: string } | null = null;
  if (ready && previous > 0) {
    const ratio = current / previous;
    const up = current >= previous;
    const percent = Math.abs((ratio - 1) * 100).toFixed(1).replace(".", ",");
    change = {
      up,
      // Tăng quá lớn thì "gấp 7,9 lần" dễ hiểu hơn "+689,7%".
      text: ratio >= 3 ? `gấp ${ratio.toFixed(1).replace(".", ",")} lần` : `${up ? "+" : "−"}${percent}%`,
    };
  }
  const Arrow = change?.up ? ArrowUpRight : ArrowDownRight;
  return (
    <Card className="min-w-0 rounded-xl p-5 shadow-none lg:p-4 xl:p-5">
      <p className={MUTED}>{label}</p>
      <p
        className={cn(
          "mt-2 text-2xl font-medium leading-9 tabular-nums lg:text-xl xl:text-2xl 2xl:text-[30px]",
          negative && "text-destructive",
        )}
      >
        {value}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-muted-foreground">
        {change && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 font-medium tabular-nums",
              change.up ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            <Arrow className="h-3 w-3" />
            {change.text}
          </span>
        )}
        <span>{!ready ? "…" : previous === 0 ? "Kỳ trước chưa có" : `kỳ trước ${format(previous)}`}</span>
        {note && <span>· {note}</span>}
      </div>
    </Card>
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
  const [customFrom, setCustomFrom] = useState(() => inputDate(new Date()));
  const [customTo, setCustomTo] = useState(() => inputDate(new Date()));

  const range = getPeriodRange(preset, { from: customFrom, to: customTo });
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const previousEnd = new Date(range.from.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - (range.to.getTime() - range.from.getTime()));
  const prevFrom = previousStart.toISOString();
  const prevTo = previousEnd.toISOString();
  const days = Math.ceil((range.to.getTime() - range.from.getTime()) / DAY_MS);
  const groupBy = days <= 1 ? "hour" : days <= 31 ? "day" : "month";

  const { data: summary } = useDashboardSummary({ branchId, from, to });
  const { data: previous } = useDashboardSummary({ branchId, from: prevFrom, to: prevTo });
  const { data: profit } = useProfitReport({ branchId, from, to });
  const { data: cash } = useCashFlowReport({ branchId, from, to });
  const { data: previousProfit } = useProfitReport({ branchId, from: prevFrom, to: prevTo });
  const { data: previousCash } = useCashFlowReport({ branchId, from: prevFrom, to: prevTo });
  const { data: series } = useRevenueReport({ branchId, from, to, groupBy });
  const { data: branches } = useBranchComparisonReport({ from, to });
  const { data: previousBranches } = useBranchComparisonReport({ from: prevFrom, to: prevTo });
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

  // Chưa tải xong thì hiện "…", không hiện số 0 (dễ tưởng là hôm nay không bán được gì).
  const show = (ready: unknown, text: string) => (ready ? text : "…");
  const revenue = summary?.revenue ?? 0;
  const count = summary?.invoiceCount ?? 0;
  const cost = profit?.cost ?? 0;
  const spent = cash?.expenses ?? 0;
  const left = revenue - cost - spent;
  const loaded = summary && profit && cash;
  const previousLeft =
    previous && previousProfit && previousCash
      ? previous.revenue - previousProfit.cost - previousCash.expenses
      : undefined;
  const received = (cash?.cash ?? 0) + (cash?.transfer ?? 0) + (cash?.card ?? 0);
  const split = [
    { label: "Giá vốn", value: cost, color: "hsl(var(--muted-foreground) / 0.45)" },
    { label: "Chi tiêu", value: spent, color: "#eda100" },
    { label: "Lợi nhuận", value: left, color: "hsl(var(--primary))" },
  ];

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
  const showValues = chart.length <= 12 && window.innerWidth >= 768;
  const categoryTotal = (categories ?? []).reduce((s, c) => s + c.revenue, 0);
  const branchRows = [...(branches ?? [])].sort((a, b) => a.branchName.localeCompare(b.branchName, "vi"));
  const branchTotal = branchRows.reduce((s, b) => s + b.revenue, 0);
  const soldBy = (sellers?.data ?? []).filter((s) => s.revenue > 0);

  return (
    <div className="-m-4 min-h-[calc(100%+2rem)] bg-muted/50 p-4 md:p-6">
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-medium leading-8">Tổng quan</h1>
            <p className="mt-1 text-sm text-muted-foreground">{formatRange(range.from, range.to)} · bản demo</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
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
            {preset === "custom" && (
              <div className="flex items-center gap-2">
                <DatePicker value={customFrom} onChange={setCustomFrom} className="w-[132px]" />
                <span className="text-sm text-muted-foreground">-</span>
                <DatePicker value={customTo} onChange={setCustomTo} className="w-[132px]" />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi
            label="Doanh thu"
            value={show(summary, money(revenue))}
            current={summary?.revenue}
            previous={previous?.revenue}
            format={formatCompact}
          />
          <Kpi
            label="Lợi nhuận"
            value={show(loaded, money(left))}
            negative={left < 0}
            current={loaded ? left : undefined}
            previous={previousLeft}
            format={formatCompact}
          />
          <Kpi
            label="Số đơn"
            value={show(summary, String(count))}
            current={summary?.invoiceCount}
            previous={previous?.invoiceCount}
            format={String}
            note={summary?.cancelledCount ? `${summary.cancelledCount} đơn hủy` : undefined}
          />
          <Kpi
            label="Trung bình mỗi đơn"
            value={show(summary, money(count ? revenue / count : 0))}
            current={summary ? (count ? revenue / count : 0) : undefined}
            previous={
              previous ? (previous.invoiceCount ? previous.revenue / previous.invoiceCount : 0) : undefined
            }
            format={formatCompact}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className={cn(CARD, "flex flex-col lg:col-span-8")}>
            <h2 className={TITLE}>Doanh thu đi đâu</h2>
            <div className="flex flex-1 flex-col justify-center">
              <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded bg-muted">
                {loaded &&
                  split.map((part) =>
                    part.value > 0 ? (
                      <div
                        key={part.label}
                        title={`${part.label}: ${money(part.value)}`}
                        className="min-w-[2px] basis-0"
                        style={{ flexGrow: part.value, backgroundColor: part.color }}
                      />
                    ) : null,
                  )}
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {split.map((part) => (
                  <div key={part.label} className="min-w-0">
                    <p className={cn("flex items-center gap-2", MUTED)}>
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
                      {part.label}
                      {loaded && revenue > 0 && (
                        <span className="tabular-nums">
                          {part.value > 0 && part.value / revenue < 0.01 ? "<1" : Math.round((part.value / revenue) * 100)}%
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-base font-medium leading-6 tabular-nums">
                      {show(loaded, money(part.value))}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card className={cn(CARD, "lg:col-span-4")}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={TITLE}>Tiền đã thu</h2>
              <span className="text-lg font-medium tabular-nums">{show(cash, money(received))}</span>
            </div>
            <dl className="mt-2 divide-y text-sm">
              {[
                { label: "Tiền mặt", value: cash?.cash },
                { label: "Chuyển khoản", value: cash?.transfer },
                ...(cash?.card ? [{ label: "Quẹt thẻ", value: cash.card }] : []),
                { label: "Chờ xác nhận, chưa cộng", value: cash?.pending },
              ].map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="font-medium tabular-nums">{show(cash, money(row.value ?? 0))}</dd>
                </div>
              ))}
            </dl>
            {!!cash?.refunded && <p className="text-xs text-muted-foreground">Đã hoàn cọc {money(cash.refunded)}</p>}
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <Card className={cn(CARD, "xl:col-span-8")}>
            <h2 className={TITLE}>Ba cơ sở</h2>
            <table className="mt-3 w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b text-left text-[13px] text-muted-foreground">
                  <th className="pb-2 font-normal">Cơ sở</th>
                  <th className="pb-2 text-right font-normal">Doanh thu</th>
                  <th className="pb-2 text-right font-normal">So kỳ trước</th>
                  <th className="pb-2 text-right font-normal">Số đơn</th>
                  <th className="hidden pb-2 text-right font-normal md:table-cell">TB mỗi đơn</th>
                  <th className="hidden w-[24%] pb-2 pl-6 font-normal lg:table-cell">Tỷ trọng</th>
                </tr>
              </thead>
              <tbody>
                {!branches && (
                  <tr>
                    <td colSpan={6} className={cn("py-3", MUTED)}>
                      Đang tải…
                    </td>
                  </tr>
                )}
                {branchRows.map((b) => {
                  const share = branchTotal > 0 ? (b.revenue / branchTotal) * 100 : 0;
                  const change = b.revenue - (previousBranches?.find((p) => p.branchId === b.branchId)?.revenue ?? 0);
                  return (
                    <tr key={b.branchId} className="border-b last:border-0">
                      <td className="py-3">{b.branchName}</td>
                      <td className="py-3 text-right font-medium">{formatCompact(b.revenue)}</td>
                      <td
                        className={cn(
                          "py-3 text-right",
                          change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {!previousBranches || change === 0 ? "—" : `${change > 0 ? "+" : "−"}${formatCompact(Math.abs(change))}`}
                      </td>
                      <td className="py-3 text-right">{b.invoiceCount}</td>
                      <td className="hidden py-3 text-right md:table-cell">
                        {formatCompact(b.invoiceCount ? b.revenue / b.invoiceCount : 0)}
                      </td>
                      <td className="hidden py-3 pl-6 lg:table-cell">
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

          <Card className={cn(CARD, "xl:col-span-4")}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className={TITLE}>Cần xử lý</h2>
              <span className={MUTED}>Tính đến hiện tại</span>
            </div>
            <ul className="-mx-2 mt-2">
              <Todo
                to="/orders"
                label="Còn phải thu"
                detail={!partial ? "Đang tải…" : owedOld > 0 ? `${owedOld} hóa đơn quá 14 ngày` : `${owed.length} hóa đơn`}
                value={show(partial, formatCompact(owedTotal))}
                urgent={owedOld > 0}
              />
              <Todo
                to="/orders"
                label="Chờ xác nhận thanh toán"
                detail={pending ? `${pending.length} hóa đơn` : "Đang tải…"}
                value={show(pending, formatCompact(pendingTotal))}
                urgent={(pending?.length ?? 0) > 0}
              />
              <Todo
                to="/preorders"
                label="Đơn đặt cọc chưa giao"
                detail={preorders ? `${preorders.length} đơn, còn thu khi giao` : "Đang tải…"}
                value={show(preorders, formatCompact(preorderRest))}
              />
              <Todo
                to="/inventory/products"
                label="Hàng sắp hết"
                detail={
                  !stock ? "Đang tải…" : watched.length === 0 ? "Chưa đặt mức tồn tối thiểu" : `Trong ${watched.length} món theo dõi`
                }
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
              <ColumnBars data={chart} showValues={showValues} />
            </div>
          </Card>

          <Card className={cn(CARD, "xl:col-span-4")}>
            <h2 className={TITLE}>Bán được gì</h2>
            <ul className="mt-3 space-y-3">
              {(categories ?? []).map((c) => {
                const share = categoryTotal > 0 ? (c.revenue / categoryTotal) * 100 : 0;
                return (
                  <li key={c.categoryId}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatCompact(c.revenue)}, {c.quantity} món
                      </span>
                      <span className="w-10 shrink-0 text-right font-medium tabular-nums">{Math.round(share)}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
              {!categories?.length && <li className={MUTED}>{categories ? "Chưa có dữ liệu" : "Đang tải…"}</li>}
            </ul>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className={CARD}>
            <h2 className={TITLE}>Người bán</h2>
            <p className="mt-1 text-xs text-muted-foreground">Tính từ 01/10/2026</p>
            <div className="mt-2">
              {soldBy.length ? (
                <RankedBars
                  items={soldBy.map((s) => ({ key: s.sellerId, name: s.name, value: s.revenue }))}
                  formatLabel={formatCompact}
                  formatTooltip={formatFull}
                />
              ) : (
                <p className={MUTED}>{sellers ? "Chưa có ai được ghi là người bán trong kỳ này" : "Đang tải…"}</p>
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
            <p className="mt-1 text-xs text-muted-foreground">Theo số lượng</p>
            <div className="mt-2">
              {products?.length ? (
                <RankedBars
                  items={products.map((p) => ({ key: p.productId, name: p.name, value: p.quantity }))}
                  formatLabel={String}
                  formatTooltip={String}
                />
              ) : (
                <p className={MUTED}>{products ? "Chưa có dữ liệu" : "Đang tải…"}</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
