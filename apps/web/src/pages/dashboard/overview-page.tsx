// Trang Tổng quan. Bản trước đó vẫn mở được ở /dashboard-cu.
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, ReceiptText } from "lucide-react";
import { Link } from "react-router-dom";
import { DatePicker } from "@/components/shared/date-picker";
import { Card } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth-store";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import {
  useBranchComparisonReport,
  useTrendReport,
  useDashboardSummary,
  useProfitReport,
  useSalesStaffPerformanceReport,
  useTopProductsReport,
} from "@/features/reports/hooks";
import { useInvoices } from "@/features/sales/hooks";
import { usePreorders } from "@/features/preorders/hooks";
import { useStock } from "@/features/inventory/hooks";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getComparison, monthKey, monthName, recentMonths, type DemoPreset } from "./overview-period";
import { cn, formatRelativeTime } from "@/lib/utils";
import { TrendChart } from "./overview-chart";
import { MoneyValue, formatCompact, formatFull } from "./dashboard-widgets";
import type { TrendPoint } from "@/features/reports/api";

const PERIODS: { value: DemoPreset; label: string }[] = [
  { value: "today", label: "Hôm nay" },
  { value: "yesterday", label: "Hôm qua" },
  { value: "last_7_days", label: "7 ngày" },
  { value: "this_month", label: "Tháng này" },
  { value: "last_month", label: "Tháng trước" },
  { value: "this_year", label: "Năm này" },
  { value: "custom", label: "Tùy chỉnh" },
  { value: "compare", label: "So sánh tháng" },
];

const SELLER_SINCE_ISO = new Date("2026-10-01T00:00:00+07:00").toISOString();
const DAY_MS = 86_400_000;
const CARD = "rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]";
// Mỗi cơ sở giữ một màu cố định để nhận ra ngay ở bất cứ đâu trên trang.
const BRANCH_COLORS = ["hsl(var(--primary))", "#eb6834", "#1baf7a", "#eda100", "#4a3aa7", "#e87ba4"];
type Metric = "revenue" | "profit" | "orders" | "average";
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

// Trục thời gian liền mạch: ngày (hoặc giờ, tháng) không bán vẫn có điểm 0, để không bị hiểu nhầm.
function timeline(data: TrendPoint[], from: Date, to: Date, groupBy: "hour" | "day" | "month") {
  const found = new Map(data.map((d) => [d.period, d]));
  const empty = { revenue: 0, orders: 0, cost: 0, expenses: 0 };
  if (groupBy === "hour") {
    return Array.from({ length: 24 }, (_, h) => ({
      label: `${h}h`,
      ...(found.get(`${pad(h)}:00`) ?? empty),
    }));
  }
  const out: (typeof empty & { label: string })[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), groupBy === "month" ? 1 : from.getDate());
  while (cursor <= to) {
    const month = `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}`;
    const label =
      groupBy === "month"
        ? `Th ${cursor.getMonth() + 1}/${String(cursor.getFullYear()).slice(2)}`
        : `${pad(cursor.getDate())}/${pad(cursor.getMonth() + 1)}`;
    const key = groupBy === "month" ? month : `${month}-${pad(cursor.getDate())}`;
    out.push({ ...(found.get(key) ?? empty), label });
    if (groupBy === "month") cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function pick(metric: Metric, b: { revenue: number; orders: number; cost: number; expenses: number }) {
  if (metric === "revenue") return b.revenue;
  if (metric === "orders") return b.orders;
  if (metric === "profit") return b.revenue - b.cost - b.expenses;
  return b.orders ? b.revenue / b.orders : null;
}

// Một chỉ số: bấm vào để xem diễn biến của nó ở biểu đồ bên dưới.
function Kpi({
  label,
  value,
  current,
  previous,
  previousName,
  format,
  active,
  onSelect,
}: {
  label: string;
  value: React.ReactNode;
  current: number | undefined;
  previous: number | undefined;
  previousName: string;
  format: (n: number) => string;
  active: boolean;
  onSelect: () => void;
}) {
  const ready = current !== undefined && previous !== undefined;
  let change: { up: boolean; text: string } | null = null;
  if (ready && previous > 0) {
    const ratio = current / previous;
    const up = current >= previous;
    const percent = Math.abs((ratio - 1) * 100).toFixed(1).replace(".", ",");
    // Tăng quá lớn thì "gấp 7,9 lần" dễ hiểu hơn "+689,7%".
    change = { up, text: ratio >= 3 ? `gấp ${ratio.toFixed(1).replace(".", ",")} lần` : `${up ? "+" : "−"}${percent}%` };
  }
  const Arrow = change?.up ? ArrowUpRight : ArrowDownRight;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={cn(
        "relative min-w-0 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring xl:p-5",
        "bg-card",
        !active && "hover:bg-muted",
      )}
    >
      {active && <span className="absolute inset-x-0 top-0 h-0.5 bg-primary" />}
      <span className={cn("block", MUTED, active && "font-medium text-foreground")}>{label}</span>
      <span className="mt-2 block text-lg font-medium leading-9 tabular-nums tracking-tight sm:text-2xl lg:text-xl xl:text-[28px]">
        {value}
      </span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs leading-5 text-muted-foreground">
        {change && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-medium tabular-nums",
              change.up ? "text-success" : "text-destructive",
            )}
          >
            <Arrow className="h-3.5 w-3.5" />
            {change.text}
          </span>
        )}
        <span>{!ready ? "…" : `${previousName}: ${previous === 0 ? "chưa có" : format(previous)}`}</span>
      </span>
    </button>
  );
}

function CardHead({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className={TITLE}>{title}</h2>
      {meta && <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>}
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

export function OverviewPage() {
  const branchId = useReportBranchId();
  // So sánh các cơ sở và việc cần xử lý chỉ dành cho admin, giống trang trước.
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  const firstBranchId = useAuthStore((s) => s.user?.branches[0]?.id ?? "");
  const [preset, setPreset] = useState<DemoPreset>("this_month");
  // Mặc định so hai tháng đã trọn gần nhất.
  const [months, setMonths] = useState(() => {
    const now = new Date();
    return {
      a: monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      b: monthKey(new Date(now.getFullYear(), now.getMonth() - 2, 1)),
    };
  });
  const [metric, setMetric] = useState<Metric>("revenue");
  const [customFrom, setCustomFrom] = useState(() => inputDate(new Date()));
  const [customTo, setCustomTo] = useState(() => inputDate(new Date()));

  const comparison = getComparison(preset, { from: customFrom, to: customTo }, months);
  const { name, previousName, upToDay } = comparison;
  const range = { from: comparison.from, to: comparison.to };
  const previousStart = comparison.previousFrom;
  const previousEnd = comparison.previousTo;
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const prevFrom = previousStart.toISOString();
  const prevTo = previousEnd.toISOString();
  const days = Math.ceil((range.to.getTime() - range.from.getTime()) / DAY_MS);
  const groupBy = days <= 1 ? "hour" : days <= 31 ? "day" : "month";

  const { data: summary } = useDashboardSummary({ branchId, from, to });
  const { data: previous } = useDashboardSummary({ branchId, from: prevFrom, to: prevTo });
  const { data: profit } = useProfitReport({ branchId, from, to });
  const { data: previousProfit } = useProfitReport({ branchId, from: prevFrom, to: prevTo });
  const { data: trend } = useTrendReport({ branchId, from, to, groupBy });
  const { data: previousTrend } = useTrendReport({ branchId, from: prevFrom, to: prevTo, groupBy });
  const { data: branches } = useBranchComparisonReport({ from, to });
  const { data: previousBranches } = useBranchComparisonReport({ from: prevFrom, to: prevTo });
  const { data: products } = useTopProductsReport({ branchId, from, to, limit: 5, sortBy: "quantity" });
  const { data: sellers } = useSalesStaffPerformanceReport({
    branchId,
    from: from > SELLER_SINCE_ISO ? from : SELLER_SINCE_ISO,
    to,
  });
  const { data: partial } = useInvoices({ paymentStatus: "PARTIAL", status: "COMPLETED" }, { enabled: isAdmin });
  const { data: pending } = useInvoices({ paymentStatus: "PENDING", status: "COMPLETED" }, { enabled: isAdmin });
  const { data: preorders } = usePreorders({ status: "DEPOSITED" });
  const { data: stock } = useStock({ branchId: branchId ?? firstBranchId });

  // Chưa tải xong thì hiện "…", không hiện số 0 (dễ tưởng là hôm nay không bán được gì).
  const show = (ready: unknown, text: string) => (ready ? text : "…");
  const revenue = summary?.revenue ?? 0;
  const count = summary?.invoiceCount ?? 0;
  const cost = profit?.cost ?? 0;
  const spent = (trend ?? []).reduce((sum, t) => sum + t.expenses, 0);
  const left = revenue - cost - spent;
  const loaded = summary && profit && trend;
  const previousLeft =
    previous && previousProfit && previousTrend
      ? previous.revenue - previousProfit.cost - previousTrend.reduce((sum, t) => sum + t.expenses, 0)
      : undefined;
  const average = count ? revenue / count : 0;
  const previousAverage = previous ? (previous.invoiceCount ? previous.revenue / previous.invoiceCount : 0) : undefined;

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

  const nowPoints = trend ? timeline(trend, range.from, range.to, groupBy) : [];
  const beforePoints = previousTrend ? timeline(previousTrend, previousStart, previousEnd, groupBy) : [];
  // Hai tháng đặt chồng lên nhau theo ngày 1, 2, 3…; tháng nào dài hơn thì trục theo tháng đó.
  const byDayOfMonth = preset === "this_month" || preset === "last_month" || preset === "compare";
  const chart = Array.from({ length: Math.max(nowPoints.length, beforePoints.length) }, (_, i) => {
    const point = nowPoints[i];
    const old = beforePoints[i];
    return {
      label: byDayOfMonth ? String(i + 1) : (point?.label ?? ""),
      currentLabel: point?.label ?? "",
      current: point ? pick(metric, point) : null,
      previousLabel: old ? (groupBy === "hour" ? `${old.label} ${previousName.toLowerCase()}` : old.label) : "",
      previous: old ? pick(metric, old) : null,
    };
  });
  const metricName = { revenue: "Doanh thu", profit: "Lợi nhuận", orders: "Số đơn", average: "Trung bình mỗi đơn" }[metric];
  const metricFormat = metric === "orders" ? (n: number) => `${formatFull(n)} đơn` : money;
  const branchRows = [...(branches ?? [])].sort((a, b) => a.branchName.localeCompare(b.branchName, "vi"));
  const branchTotal = branchRows.reduce((s, b) => s + b.revenue, 0);
  const soldBy = (sellers?.data ?? []).filter((s) => s.revenue > 0);
  const topSeller = soldBy[0]?.revenue ?? 0;
  const topProduct = products?.[0]?.quantity ?? 0;

  return (
    <div className="-m-4 min-h-[calc(100%+2rem)] bg-muted/50 p-4 md:p-6">
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-medium leading-8">Tổng quan</h1>
            <p className="mt-1 text-sm text-muted-foreground">{preset === "compare"
                ? `${name} so với ${previousName.toLowerCase()}${upToDay ? `, tính đến ngày ${upToDay}` : ""}`
                : formatRange(range.from, range.to)}{" "}
              ·{" "}
              <Link to="/dashboard-cu" className="underline underline-offset-2 hover:text-foreground">
                Xem trang cũ
              </Link></p>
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
            {preset === "compare" && (
              <div className="flex items-center gap-2">
                {(["a", "b"] as const).map((side) => (
                  <div key={side} className="flex items-center gap-2">
                    {side === "b" && <span className="text-sm text-muted-foreground">so với</span>}
                    <Select value={months[side]} onValueChange={(v) => setMonths((m) => ({ ...m, [side]: v }))}>
                      <SelectTrigger
                        aria-label={side === "a" ? "Tháng đang xem" : "Tháng đem ra so"}
                        className="w-[152px] rounded-lg shadow-none"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {recentMonths().map((key) => (
                          <SelectItem key={key} value={key}>
                            {monthName(key)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            )}
            {preset === "custom" && (
              <div className="flex items-center gap-2">
                <DatePicker value={customFrom} onChange={setCustomFrom} className="w-[132px]" />
                <span className="text-sm text-muted-foreground">-</span>
                <DatePicker value={customTo} onChange={setCustomTo} className="w-[132px]" />
              </div>
            )}
          </div>
        </div>

        <Card className="overflow-hidden rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
          <div className="grid grid-cols-2 gap-px border-b bg-border lg:grid-cols-4">
            <Kpi
              label="Doanh thu"
              value={summary ? <MoneyValue value={revenue} /> : "…"}
              current={summary?.revenue}
              previous={previous?.revenue}
              previousName={previousName}
              format={formatCompact}
              active={metric === "revenue"}
              onSelect={() => setMetric("revenue")}
            />
            <Kpi
              label="Lợi nhuận"
              value={loaded ? <MoneyValue value={left} className={left < 0 ? "text-destructive" : undefined} /> : "…"}
              current={loaded ? left : undefined}
              previous={previousLeft}
              previousName={previousName}
              format={formatCompact}
              active={metric === "profit"}
              onSelect={() => setMetric("profit")}
            />
            <Kpi
              label="Số đơn"
              value={show(summary, formatFull(count))}
              current={summary?.invoiceCount}
              previous={previous?.invoiceCount}
              previousName={previousName}
              format={formatFull}
              active={metric === "orders"}
              onSelect={() => setMetric("orders")}
            />
            <Kpi
              label="Trung bình mỗi đơn"
              value={summary ? <MoneyValue value={average} /> : "…"}
              current={summary ? average : undefined}
              previous={previousAverage}
              previousName={previousName}
              format={formatCompact}
              active={metric === "average"}
              onSelect={() => setMetric("average")}
            />
          </div>
          <div className="p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={TITLE}>
                {metricName} theo {groupBy === "hour" ? "giờ" : groupBy === "day" ? "ngày" : "tháng"}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-2">
                  <span className="h-0.5 w-4 rounded-full bg-primary" />
                  {name}
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-4 border-t-2 border-dashed border-muted-foreground/50" />
                  {previousName}
                  {preset !== "compare" && ` (${formatRange(previousStart, previousEnd)})`}
                </span>
              </div>
            </div>
            <div className="mt-4 h-64 xl:h-72">
              {trend ? (
                <TrendChart data={chart} format={metricFormat} />
              ) : (
                <p className={MUTED}>Đang tải…</p>
              )}
            </div>
          </div>
        </Card>

        {isAdmin && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className={cn(CARD, "lg:col-span-8")}>
              <CardHead title="Ba cơ sở" meta={`So với ${previousName.toLowerCase()}`} />
              <table className="mt-4 w-full text-sm tabular-nums">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-normal">Cơ sở</th>
                    <th className="pb-2 text-right font-normal">Doanh thu</th>
                    <th className="pb-2 text-right font-normal">Tăng giảm</th>
                    <th className="pb-2 text-right font-normal">Số đơn</th>
                    <th className="hidden pb-2 text-right font-normal xl:table-cell">TB mỗi đơn</th>
                    <th className="hidden w-[26%] pb-2 pl-6 font-normal md:table-cell">Tỷ trọng</th>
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
                  {branchRows.map((b, i) => {
                    const share = branchTotal > 0 ? (b.revenue / branchTotal) * 100 : 0;
                    const change = b.revenue - (previousBranches?.find((p) => p.branchId === b.branchId)?.revenue ?? 0);
                    const color = BRANCH_COLORS[i % BRANCH_COLORS.length];
                    return (
                      <tr key={b.branchId} className="border-b transition-colors last:border-0 hover:bg-muted/40">
                        <td className="py-3">
                          <span className="flex items-center gap-2">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                            {b.branchName}
                          </span>
                        </td>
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
                        <td className="hidden py-3 text-right xl:table-cell">
                          {formatCompact(b.invoiceCount ? b.revenue / b.invoiceCount : 0)}
                        </td>
                        <td className="hidden py-3 pl-6 md:table-cell">
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 flex-1 rounded-full bg-muted">
                              <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: color }} />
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

            <Card className={cn(CARD, "lg:col-span-4")}>
              <CardHead title="Cần xử lý" meta="Tính đến hiện tại" />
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
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className={CARD}>
            <CardHead title="Top sản phẩm" meta="Số lượng bán" />
            <ol className="mt-2 divide-y">
              {(products ?? []).map((p, i) => (
                <li key={p.productId} className="flex items-center gap-3 py-3 text-sm">
                  <span className="w-4 shrink-0 tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 leading-5">{p.name}</span>
                  <span
                    className={cn("shrink-0 font-medium tabular-nums", p.quantity === topProduct && "text-primary")}
                  >
                    {p.quantity}
                  </span>
                </li>
              ))}
              {!products?.length && <li className={cn("py-3", MUTED)}>{products ? "Chưa có dữ liệu" : "Đang tải…"}</li>}
            </ol>
          </Card>

          <Card className={CARD}>
            <CardHead title="Top nhân viên" meta="Từ 01/10/2026" />
            <ul className="mt-4 space-y-4">
              {soldBy.map((s) => (
                <li key={s.sellerId} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    {s.name.trim().split(/\s+/).pop()?.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate">{s.name}</span>
                      <span className="shrink-0 font-medium tabular-nums">{formatCompact(s.revenue)}</span>
                    </div>
                    <div className="mt-2 h-1 rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${topSeller > 0 ? (s.revenue / topSeller) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                </li>
              ))}
              {!soldBy.length && (
                <li className={MUTED}>{sellers ? "Chưa có ai được ghi là người bán trong kỳ này" : "Đang tải…"}</li>
              )}
            </ul>
            {!!sellers?.unassignedRevenue && (
              <p className="mt-4 border-t pt-3 text-xs leading-5 text-muted-foreground">
                {formatCompact(sellers.unassignedRevenue)} hàng bán chưa ghi người bán, nên bảng này chưa đầy đủ
              </p>
            )}
          </Card>

          <Card className="flex flex-col overflow-hidden rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
            <div className="px-5 pb-2 pt-5">
              <CardHead title="Hoạt động gần đây" />
            </div>
            <div className="relative h-80 lg:h-auto lg:min-h-80 lg:flex-1">
              <div className="scrollbar-thin absolute inset-0 overflow-y-auto px-5 pb-2" tabIndex={0}>
                <ul className="divide-y">
                  {(summary?.recentActivities ?? []).map((activity) => {
                    const isCancelled = activity.type === "CANCELLED";
                    return (
                      <li key={`${activity.type}-${activity.id}`} className="flex gap-3 py-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <ReceiptText className="h-4 w-4" strokeWidth={1.5} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-5">
                            <span className="font-medium text-primary">{activity.userName}</span>{" "}
                            <span className={isCancelled ? "text-destructive" : "text-[hsl(142_72%_27%)]"}>
                              {isCancelled ? "vừa hủy đơn hàng" : "vừa bán đơn hàng"}
                            </span>{" "}
                            với giá trị{" "}
                            <span className="whitespace-nowrap font-medium tabular-nums">
                              {money(activity.totalAmount)}
                            </span>
                          </p>
                          <p className="text-xs leading-5 text-muted-foreground">
                            {activity.at ? formatRelativeTime(activity.at) : ""}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                  {!summary?.recentActivities.length && (
                    <li className={cn("py-3", MUTED)}>{summary ? "Chưa có hoạt động" : "Đang tải…"}</li>
                  )}
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
